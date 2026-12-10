import { NextResponse } from 'next/server'
import { createMarketingCampaignSchema } from '@/lib/marketing-validation'
import { canManageMarketingCampaign } from '@/lib/marketing-permissions'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'

export async function GET() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  const { data: membership, error: membershipError } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', organizationId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (membershipError || !membership?.role) {
    return NextResponse.json({ error: 'تعذر التحقق من صلاحيات المؤسسة.' }, { status: 503 })
  }

  const isAdmin = ['owner', 'admin'].includes(membership.role)
  const { data, error } = await supabase
    .from('marketing_campaigns')
    .select('id, name, objective, platform, status, start_date, end_date, notes, created_at, updated_at, created_by')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Marketing campaign list failed:', error.code)
    return NextResponse.json({ error: 'تعذر تحميل الحملات التسويقية.' }, { status: 503 })
  }

  return NextResponse.json({
    campaigns: (data ?? []).map(campaign => ({
      ...campaign,
      can_manage: canManageMarketingCampaign(user.id, campaign.created_by, membership.role),
    })),
  })
}

export async function POST(request: Request) {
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

  const parsed = createMarketingCampaignSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })
  }

  const { data, error } = await supabase
    .from('marketing_campaigns')
    .insert({
      ...parsed.data,
      organization_id: organizationId,
      created_by: user.id,
    })
    .select('id, name, objective, platform, status, start_date, end_date, notes, created_at, updated_at, created_by')
    .single()

  if (error || !data) {
    console.error('Marketing campaign create failed:', error?.code)
    return NextResponse.json({ error: 'تعذر حفظ الحملة. تحقق من البيانات وحاول مرة أخرى.' }, { status: 503 })
  }

  await writeAuditLog(supabase, organizationId, user.id, 'create', 'marketing_campaign', data.id, {
    name: data.name,
    platform: data.platform,
  })

  return NextResponse.json({ campaign: { ...data, can_manage: true } }, { status: 201 })
}
