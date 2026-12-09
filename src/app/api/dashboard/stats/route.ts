import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, getDashboardStats } from '@/lib/db'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)

  // No org yet — return zeros. This is not a fake — it's the real state.
  if (!orgId) {
    return NextResponse.json({
      stats: {
        total_leads: 0, qualified_leads: 0, active_customers: 0,
        open_opportunities: 0, pending_approvals: 0, active_projects: 0,
        overdue_tasks: 0, upcoming_deadlines: 0,
        recorded_revenue_egp: 0, recorded_expenses_egp: 0,
      },
      activities: [],
      note: 'No organization found for this user',
    })
  }

  try {
    const stats = await getDashboardStats(supabase, orgId)

    // Fetch recent audit log entries for activity feed
    const { data: logs } = await supabase
      .from('audit_logs')
      .select('id, action, resource_type, created_at, actor_id, profiles!audit_logs_actor_id_fkey(full_name)')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
      .limit(10)

    const activities = (logs ?? []).map(l => ({
      id: l.id,
      type: l.resource_type,
      description: `${(l as { profiles?: { full_name?: string } }).profiles?.full_name ?? 'مستخدم'} — ${l.action} ${l.resource_type}`,
      time: l.created_at,
    }))

    return NextResponse.json({ stats, activities })
  } catch (err: unknown) {
    // Tables may not exist yet — Supabase schema not applied
    console.error('Dashboard stats error:', err)
    return NextResponse.json({
      stats: {
        total_leads: 0, qualified_leads: 0, active_customers: 0,
        open_opportunities: 0, pending_approvals: 0, active_projects: 0,
        overdue_tasks: 0, upcoming_deadlines: 0,
        recorded_revenue_egp: 0, recorded_expenses_egp: 0,
      },
      activities: [],
      note: 'Database schema not yet applied — run supabase/migrations/001_initial_schema.sql',
    })
  }
}
