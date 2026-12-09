import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, getTeamMembers, writeAuditLog } from '@/lib/db'
import { z } from 'zod'

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(['admin', 'member']).default('member'),
})

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data, error } = await getTeamMembers(supabase, orgId)
  if (error) return NextResponse.json({ error: (error as { message?: string })?.message ?? 'DB error' }, { status: 500 })

  return NextResponse.json({ members: data ?? [] })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // Only owner/admin can invite
  const { data: memberRow } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', orgId)
    .eq('user_id', user.id)
    .maybeSingle()

  const role = (memberRow as { role?: string } | null)?.role
  if (!role || !['owner', 'admin'].includes(role)) {
    return NextResponse.json({ error: 'Only admins can invite members' }, { status: 403 })
  }

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = inviteSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })

  const { data: inv, error } = await supabase
    .from('invitations')
    .insert({
      organization_id: orgId,
      email: parsed.data.email,
      role: parsed.data.role,
      invited_by: user.id,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await writeAuditLog(supabase, orgId, user.id, 'invite', 'member', undefined, {
    email: parsed.data.email,
    role: parsed.data.role,
  })

  return NextResponse.json({
    invitation: inv,
    note: 'Invitation created. Email delivery requires email integration to be configured.',
  }, { status: 201 })
}
