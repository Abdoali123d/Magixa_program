import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, getTransactions, getFinanceSummary, writeAuditLog } from '@/lib/db'
import { z } from 'zod'

const createTxSchema = z.object({
  type: z.enum(['income', 'expense']),
  amount_egp: z.number().positive().max(99_999_999),
  category: z.string().min(1).max(100).trim(),
  description: z.string().min(2).max(500).trim(),
  project_id: z.string().uuid().optional(),
  reference: z.string().max(200).optional(),
  transaction_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})

export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // Finance is admin-only — check role
  const { data: member } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', orgId)
    .eq('user_id', user.id)
    .single()

  if (!member || !['owner', 'admin'].includes(member.role)) {
    return NextResponse.json({ error: 'Finance access requires admin role' }, { status: 403 })
  }

  const url = new URL(request.url)
  const summaryOnly = url.searchParams.get('summary') === '1'

  if (summaryOnly) {
    const summary = await getFinanceSummary(supabase, orgId)
    return NextResponse.json({ summary })
  }

  const { data, error } = await getTransactions(supabase, orgId)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const summary = await getFinanceSummary(supabase, orgId)
  return NextResponse.json({ transactions: data ?? [], summary })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data: member } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', orgId)
    .eq('user_id', user.id)
    .single()

  if (!member || !['owner', 'admin'].includes(member.role)) {
    return NextResponse.json({ error: 'Finance access requires admin role' }, { status: 403 })
  }

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = createTxSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })

  const { data, error } = await supabase
    .from('financial_transactions')
    .insert({ ...parsed.data, organization_id: orgId, recorded_by: user.id })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await writeAuditLog(supabase, orgId, user.id, 'create', 'financial_transaction', data.id, {
    type: data.type, amount: data.amount_egp, category: data.category,
  })

  return NextResponse.json({ transaction: data }, { status: 201 })
}
