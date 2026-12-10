import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'

const platformSchema = z.enum([
  'فيسبوك',
  'إنستغرام',
  'لينكدإن',
  'تيك توك',
  'واتساب',
  'عضوي / محتوى',
  'متعدد',
])

const updateSchema = z.object({
  name: z.string().trim().min(2).max(200).optional(),
  objective: z.string().max(200).optional().nullable(),
  platform: platformSchema.optional(),
  status: z.enum(['draft', 'active', 'paused', 'ended']).optional(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
}).superRefine((value, ctx) => {
  if (value.start_date && value.end_date && value.end_date < value.start_date) {
    ctx.addIssue({
      code: 'custom',
      path: ['end_date'],
      message: 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية.',
    })
  }
})

type RouteContext = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: RouteContext) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })
  }
  if (Object.keys(parsed.data).length === 0) {
    return NextResponse.json({ error: 'No campaign fields supplied' }, { status: 400 })
  }

  const { data: existing, error: lookupError } = await supabase
    .from('marketing_campaigns')
    .select('id, start_date, end_date')
    .eq('id', id)
    .eq('organization_id', organizationId)
    .maybeSingle()

  if (lookupError) {
    console.error('Marketing campaign lookup failed:', lookupError.code)
    return NextResponse.json({ error: 'تعذر تحميل الحملة.' }, { status: 503 })
  }
  if (!existing) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })

  const nextStartDate = parsed.data.start_date !== undefined ? parsed.data.start_date : existing.start_date
  const nextEndDate = parsed.data.end_date !== undefined ? parsed.data.end_date : existing.end_date
  if (nextStartDate && nextEndDate && nextEndDate < nextStartDate) {
    return NextResponse.json({
      error: 'Validation failed',
      details: { end_date: ['تاريخ النهاية يجب أن يكون بعد تاريخ البداية.'] },
    }, { status: 422 })
  }

  const { data, error } = await supabase
    .from('marketing_campaigns')
    .update(parsed.data)
    .eq('id', id)
    .eq('organization_id', organizationId)
    .select('id, name, objective, platform, status, start_date, end_date, notes, created_at, updated_at, created_by')
    .maybeSingle()

  if (error) {
    console.error('Marketing campaign update failed:', error.code)
    return NextResponse.json({ error: 'تعذر تحديث الحملة.' }, { status: 503 })
  }
  if (!data) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })

  await writeAuditLog(supabase, organizationId, user.id, 'update', 'marketing_campaign', id, parsed.data)
  return NextResponse.json({ campaign: data })
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  const { data, error } = await supabase
    .from('marketing_campaigns')
    .delete()
    .eq('id', id)
    .eq('organization_id', organizationId)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('Marketing campaign delete failed:', error.code)
    return NextResponse.json({ error: 'تعذر حذف الحملة.' }, { status: 503 })
  }
  if (!data) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })

  await writeAuditLog(supabase, organizationId, user.id, 'delete', 'marketing_campaign', id)
  return NextResponse.json({ success: true })
}
