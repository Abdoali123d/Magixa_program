import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'
import { z } from 'zod'

const schema = z.object({
  title: z.string().min(2).max(300).trim(),
  description: z.string().max(2000).optional(),
  value_egp: z.number().positive().optional(),
  probability: z.number().min(0).max(100).optional(),
  status: z.string().default('NEW'),
  expected_close_date: z.string().optional(),
  lead_id: z.string().uuid().optional(),
  customer_id: z.string().uuid().optional(),
})

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ opportunities: [] })

  const { data, error } = await supabase
    .from('sales_opportunities')
    .select('*')
    .eq('organization_id', orgId)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ opportunities: [], note: error.message })
  return NextResponse.json({ opportunities: data ?? [] })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'No organization' }, { status: 403 })

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })

  const { data, error } = await supabase
    .from('sales_opportunities')
    .insert({ ...parsed.data, organization_id: orgId })
    .select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await writeAuditLog(supabase, orgId, user.id, 'create', 'sales_opportunity', data.id, { title: data.title })
  return NextResponse.json({ opportunity: data }, { status: 201 })
}
