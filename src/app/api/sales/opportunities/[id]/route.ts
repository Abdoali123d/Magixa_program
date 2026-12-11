import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'

const leadStatuses = [
  'NEW', 'RESEARCHED', 'QUALIFIED', 'CONTACTED', 'REPLIED', 'INTERESTED',
  'MEETING_REQUESTED', 'PROPOSAL_SENT', 'NEGOTIATION', 'WON', 'LOST',
  'NOT_INTERESTED', 'FOLLOW_UP_LATER',
] as const

const updateSchema = z.object({
  title: z.string().min(2).max(300).trim().optional(),
  description: z.string().max(2000).nullable().optional(),
  value_egp: z.number().nonnegative().max(9999999999.99).nullable().optional(),
  probability: z.number().int().min(0).max(100).nullable().optional(),
  status: z.enum(leadStatuses).optional(),
  expected_close_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  lead_id: z.string().uuid().nullable().optional(),
  customer_id: z.string().uuid().nullable().optional(),
  assigned_to: z.string().uuid().nullable().optional(),
}).strict().refine(value => Object.keys(value).length > 0, {
  message: 'At least one field must be provided',
})

type Context = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid opportunity ID' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  const { data, error } = await supabase
    .from('sales_opportunities')
    .select('*')
    .eq('id', id)
    .eq('organization_id', organizationId)
    .maybeSingle()

  if (error) return NextResponse.json({ error: 'Unable to load opportunity' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 })
  return NextResponse.json({ opportunity: data })
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid opportunity ID' }, { status: 400 })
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
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })

  const { data, error } = await supabase
    .from('sales_opportunities')
    .update(parsed.data)
    .eq('id', id)
    .eq('organization_id', organizationId)
    .select()
    .maybeSingle()

  if (error) return NextResponse.json({ error: 'Unable to update opportunity' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 })

  await writeAuditLog(supabase, organizationId, user.id, 'update', 'sales_opportunity', id, {
    updated_fields: Object.keys(parsed.data),
    status: data.status,
    probability: data.probability,
  })
  return NextResponse.json({ opportunity: data })
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid opportunity ID' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  const { data, error } = await supabase
    .from('sales_opportunities')
    .delete()
    .eq('id', id)
    .eq('organization_id', organizationId)
    .select('id,title')
    .maybeSingle()

  if (error) return NextResponse.json({ error: 'Unable to delete opportunity' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 })

  await writeAuditLog(supabase, organizationId, user.id, 'delete', 'sales_opportunity', id, {
    title: data.title,
  })
  return NextResponse.json({ deleted: true, id: data.id })
}
