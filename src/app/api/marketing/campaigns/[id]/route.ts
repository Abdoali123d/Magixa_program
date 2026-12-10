import { NextResponse } from 'next/server'
import { updateMarketingCampaignSchema } from '@/lib/marketing-validation'
import { canManageMarketingCampaign } from '@/lib/marketing-permissions'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'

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

  const parsed = updateMarketingCampaignSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })
  }
  if (Object.keys(parsed.data).length === 0) {
    return NextResponse.json({ error: 'No campaign fields supplied' }, { status: 400 })
  }

  const { data: existing, error: lookupError } = await supabase
    .from('marketing_campaigns')
    .select('id, start_date, end_date, created_by')
    .eq('id', id)
    .eq('organization_id', organizationId)
    .maybeSingle()

  if (lookupError) {
    console.error('Marketing campaign lookup failed:', lookupError.code)
    return NextResponse.json({ error: 'تعذر تحميل الحملة.' }, { status: 503 })
  }
  if (!existing) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })

  const { data: membership, error: membershipError } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', organizationId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (membershipError || !membership?.role) {
    return NextResponse.json({ error: 'تعذر التحقق من صلاحيات المؤسسة.' }, { status: 503 })
  }
  const canManage = canManageMarketingCampaign(user.id, existing.created_by, membership.role)
  if (!canManage) return NextResponse.json({ error: 'هذه الحملة لا يمكن تعديلها إلا بواسطة منشئها أو مدير المؤسسة.' }, { status: 403 })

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
  return NextResponse.json({ campaign: { ...data, can_manage: true } })
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  const { data: existing, error: lookupError } = await supabase
    .from('marketing_campaigns')
    .select('id, created_by')
    .eq('id', id)
    .eq('organization_id', organizationId)
    .maybeSingle()

  if (lookupError) {
    console.error('Marketing campaign lookup failed:', lookupError.code)
    return NextResponse.json({ error: 'تعذر تحميل الحملة.' }, { status: 503 })
  }
  if (!existing) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })

  const { data: membership, error: membershipError } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', organizationId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (membershipError || !membership?.role) {
    return NextResponse.json({ error: 'تعذر التحقق من صلاحيات المؤسسة.' }, { status: 503 })
  }
  const canManage = canManageMarketingCampaign(user.id, existing.created_by, membership.role)
  if (!canManage) return NextResponse.json({ error: 'هذه الحملة لا يمكن حذفها إلا بواسطة منشئها أو مدير المؤسسة.' }, { status: 403 })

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
