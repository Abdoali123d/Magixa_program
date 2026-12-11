import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'

const updateSchema = z.object({
  company_name: z.string().min(2).max(200).trim().optional(),
  industry: z.string().max(100).nullable().optional(),
  website: z.string().url().or(z.literal('')).nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
}).strict().refine(value => Object.keys(value).length > 0, {
  message: 'At least one field must be provided',
})

type Context = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid customer ID' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  const { data, error } = await supabase
    .from('customers')
    .select('*, contacts(id,full_name,is_primary)')
    .eq('id', id)
    .eq('organization_id', organizationId)
    .is('deleted_at', null)
    .maybeSingle()

  if (error) return NextResponse.json({ error: 'Unable to load customer' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Customer not found' }, { status: 404 })
  return NextResponse.json({ customer: data })
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid customer ID' }, { status: 400 })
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
    .from('customers')
    .update(parsed.data)
    .eq('id', id)
    .eq('organization_id', organizationId)
    .is('deleted_at', null)
    .select()
    .maybeSingle()

  if (error) return NextResponse.json({ error: 'Unable to update customer' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Customer not found' }, { status: 404 })

  await writeAuditLog(supabase, organizationId, user.id, 'update', 'customer', id, {
    updated_fields: Object.keys(parsed.data),
    company_name: data.company_name,
  })
  return NextResponse.json({ customer: data })
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid customer ID' }, { status: 400 })
  }

  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  const { data, error } = await supabase
    .from('customers')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('organization_id', organizationId)
    .is('deleted_at', null)
    .select('id,company_name')
    .maybeSingle()

  if (error) return NextResponse.json({ error: 'Unable to archive customer' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Customer not found' }, { status: 404 })

  await writeAuditLog(supabase, organizationId, user.id, 'archive', 'customer', id, {
    company_name: data.company_name,
  })
  return NextResponse.json({ archived: true, id: data.id })
}
