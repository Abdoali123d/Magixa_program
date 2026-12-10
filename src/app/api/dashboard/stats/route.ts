import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, getDashboardStats } from '@/lib/db'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)

  if (!orgId) {
    return NextResponse.json({
      stats: {
        total_leads: 0, qualified_leads: 0, active_customers: 0,
        open_opportunities: 0, pending_approvals: 0, active_projects: 0,
        overdue_tasks: 0, upcoming_deadlines: 0,
        recorded_revenue_egp: null, recorded_expenses_egp: null, finance_access: false,
      },
      activities: [],
    })
  }

  try {
    const { data: membership, error: membershipError } = await supabase
      .from('organization_members')
      .select('role')
      .eq('organization_id', orgId)
      .eq('user_id', user.id)
      .maybeSingle()

    if (membershipError) throw membershipError

    const canViewFinance = membership?.role === 'owner' || membership?.role === 'admin'
    const stats = await getDashboardStats(supabase, orgId, canViewFinance)

    // Simple audit log fetch — no FK join to avoid constraint name issues
    const { data: logs } = await supabase
      .from('audit_logs')
      .select('id, action, resource_type, created_at, actor_id')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
      .limit(10)

    // Fetch actor names separately to avoid FK hint issues
    const actorIds = [...new Set((logs ?? []).map(l => l.actor_id).filter(Boolean))]
    let actorNames: Record<string, string> = {}
    if (actorIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', actorIds)
      actorNames = Object.fromEntries((profiles ?? []).map(p => [p.id, p.full_name]))
    }

    const ACTION_LABELS: Record<string, string> = {
      create: 'أضاف',
      update: 'عدّل',
      delete: 'حذف',
      invite: 'دعا',
      approval_approved: 'وافق على',
      approval_rejected: 'رفض',
    }

    const RESOURCE_LABELS: Record<string, string> = {
      lead: 'عميل محتمل',
      customer: 'عميل',
      project: 'مشروع',
      task: 'مهمة',
      financial_transaction: 'معاملة مالية',
      knowledge_document: 'مستند',
      approval_request: 'طلب موافقة',
      content_item: 'محتوى',
      marketing_campaign: 'حملة تسويقية',
    }

    const activities = (logs ?? []).map(l => ({
      id: l.id,
      type: l.resource_type,
      description: `${actorNames[l.actor_id] ?? 'مستخدم'} ${ACTION_LABELS[l.action] ?? l.action} ${RESOURCE_LABELS[l.resource_type] ?? l.resource_type}`,
      time: l.created_at,
    }))

    return NextResponse.json({ stats, activities })
  } catch (err: unknown) {
    console.error('Dashboard stats error:', err)
    return NextResponse.json(
      { error: 'تعذر تحميل بيانات لوحة التحكم كاملة. حاول مرة أخرى.' },
      { status: 503 }
    )
  }
}
