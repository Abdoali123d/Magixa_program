import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'
import type { SupabaseClient } from '@supabase/supabase-js'

async function requireAdmin(supabase: SupabaseClient, orgId: string, userId: string) {
  const { data } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', orgId)
    .eq('user_id', userId)
    .single()
  const row = data as { role: string } | null
  return row && ['owner', 'admin'].includes(row.role)
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const isAdmin = await requireAdmin(supabase as unknown as SupabaseClient, orgId, user.id)
  if (!isAdmin) return NextResponse.json({ error: 'Finance access requires admin role' }, { status: 403 })

  const { error } = await supabase
    .from('financial_transactions')
    .delete()
    .eq('id', id)
    .eq('organization_id', orgId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await writeAuditLog(supabase, orgId, user.id, 'delete', 'financial_transaction', id)
  return NextResponse.json({ success: true })
}
