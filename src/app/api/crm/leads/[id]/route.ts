import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'
import { z } from 'zod'

const updateSchema = z.object({
  status: z.enum(['NEW','RESEARCHED','QUALIFIED','CONTACTED','REPLIED','INTERESTED',
    'MEETING_REQUESTED','PROPOSAL_SENT','NEGOTIATION','WON','LOST','NOT_INTERESTED','FOLLOW_UP_LATER']).optional(),
  notes: z.string().max(2000).optional(),
  score: z.number().min(0).max(100).optional(),
  assigned_to: z.string().uuid().optional().nullable(),
  is_blocked: z.boolean().optional(),
  blocked_reason: z.string().max(500).optional(),
  suggested_service: z.string().max(200).optional(),
})

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })

  const updateData: Record<string, unknown> = { ...parsed.data }
  if (parsed.data.status === 'CONTACTED') updateData.last_contacted_at = new Date().toISOString()

  const { data, error } = await supabase
    .from('leads')
    .update(updateData)
    .eq('id', id)
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .select()
    .single()

  if (error || !data) return NextResponse.json({ error: error?.message ?? 'Not found' }, { status: 404 })

  await writeAuditLog(supabase, orgId, user.id, 'update', 'lead', id, parsed.data as Record<string, unknown>)
  return NextResponse.json({ lead: data })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { error } = await supabase
    .from('leads')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('organization_id', orgId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await writeAuditLog(supabase, orgId, user.id, 'delete', 'lead', id)
  return NextResponse.json({ success: true })
}
