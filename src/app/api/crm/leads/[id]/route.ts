import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'
import { normalizeDomain, normalizePhone } from '@/lib/utils'
import { z } from 'zod'

const leadStatuses = [
  'NEW', 'RESEARCHED', 'QUALIFIED', 'CONTACTED', 'REPLIED', 'INTERESTED',
  'MEETING_REQUESTED', 'PROPOSAL_SENT', 'NEGOTIATION', 'WON', 'LOST',
  'NOT_INTERESTED', 'FOLLOW_UP_LATER',
] as const

const updateSchema = z.object({
  business_name: z.string().min(2).max(200).trim().optional(),
  business_category: z.string().max(100).nullable().optional(),
  location: z.string().max(200).nullable().optional(),
  website: z.string().url().or(z.literal('')).nullable().optional(),
  phone: z.string().max(30).nullable().optional(),
  email: z.string().email().or(z.literal('')).nullable().optional(),
  contact_name: z.string().max(200).nullable().optional(),
  source_url: z.string().url().or(z.literal('')).nullable().optional(),
  potential_problem: z.string().max(500).nullable().optional(),
  suggested_service: z.string().max(200).nullable().optional(),
  status: z.enum(leadStatuses).optional(),
  confidence_score: z.number().int().min(0).max(100).nullable().optional(),
  score: z.number().int().min(0).max(100).nullable().optional(),
  researched_at: z.string().datetime().nullable().optional(),
  last_contacted_at: z.string().datetime().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  assigned_to: z.string().uuid().nullable().optional(),
  is_blocked: z.boolean().optional(),
  blocked_reason: z.string().max(500).nullable().optional(),
}).strict().refine(value => Object.keys(value).length > 0, {
  message: 'At least one field must be provided',
})

type Context = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid lead ID' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  let body: unknown
  try { body = await request.json() } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })
  }

  const updates: Record<string, unknown> = { ...parsed.data }
  if (Object.prototype.hasOwnProperty.call(parsed.data, 'phone')) {
    updates.phone_normalized = parsed.data.phone ? normalizePhone(parsed.data.phone) : null
  }
  if (Object.prototype.hasOwnProperty.call(parsed.data, 'website')) {
    updates.domain_normalized = parsed.data.website ? normalizeDomain(parsed.data.website) : null
  }
  if (parsed.data.status === 'CONTACTED' && !parsed.data.last_contacted_at) {
    updates.last_contacted_at = new Date().toISOString()
  }
  if (parsed.data.is_blocked === false && !Object.prototype.hasOwnProperty.call(parsed.data, 'blocked_reason')) {
    updates.blocked_reason = null
  }

  const { data, error } = await supabase
    .from('leads')
    .update(updates)
    .eq('id', id)
    .eq('organization_id', organizationId)
    .is('deleted_at', null)
    .select()
    .maybeSingle()

  if (error) return NextResponse.json({ error: 'Unable to update lead' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Lead not found' }, { status: 404 })

  await writeAuditLog(supabase, organizationId, user.id, 'update', 'lead', id, {
    updated_fields: Object.keys(parsed.data),
    status: data.status,
    is_blocked: data.is_blocked,
  })

  return NextResponse.json({ lead: data })
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid lead ID' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  const { data, error } = await supabase
    .from('leads')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('organization_id', organizationId)
    .is('deleted_at', null)
    .select('id,business_name')
    .maybeSingle()

  if (error) return NextResponse.json({ error: 'Unable to archive lead' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Lead not found' }, { status: 404 })

  await writeAuditLog(supabase, organizationId, user.id, 'archive', 'lead', id, {
    business_name: data.business_name,
  })

  return NextResponse.json({ archived: true, id: data.id })
}
