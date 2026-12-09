import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId } from '@/lib/db'

export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ report: null })

  const url = new URL(request.url)
  const period = url.searchParams.get('period') ?? 'all'

  let dateFilter: string | null = null
  if (period === '30d') dateFilter = new Date(Date.now() - 30 * 86400_000).toISOString()
  if (period === '7d') dateFilter = new Date(Date.now() - 7 * 86400_000).toISOString()

  const inPeriod = <Q extends { gte: (column: string, value: string) => Q }>(query: Q): Q =>
    dateFilter ? query.gte('created_at', dateFilter) : query

  const today = new Date().toISOString().split('T')[0]
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()

  try {
    const [
      { data: allLeads },
      { data: leadsThisMonth },
      { data: projects },
      { data: tasks },
      { data: overdueTasks },
      { data: finance },
      { data: agents },
      { count: pendingApprovals },
    ] = await Promise.all([
      inPeriod(supabase.from('leads').select('status').eq('organization_id', orgId).is('deleted_at', null)),
      supabase.from('leads').select('id').eq('organization_id', orgId).is('deleted_at', null).gte('created_at', monthStart),
      inPeriod(supabase.from('projects').select('status').eq('organization_id', orgId).is('deleted_at', null)),
      inPeriod(supabase.from('tasks').select('status').eq('organization_id', orgId).is('deleted_at', null)),
      supabase.from('tasks').select('id').eq('organization_id', orgId).is('deleted_at', null).not('status', 'in', '("done","cancelled")').lt('due_date', today),
      inPeriod(supabase.from('financial_transactions').select('type, amount_egp').eq('organization_id', orgId)),
      inPeriod(supabase.from('agent_executions').select('status').eq('organization_id', orgId)),
      supabase.from('approval_requests').select('*', { count: 'exact', head: true }).eq('organization_id', orgId).eq('status', 'pending'),
    ])

    // Leads by status
    const leadsByStatus: Record<string, number> = {}
    for (const l of allLeads ?? []) {
      leadsByStatus[l.status] = (leadsByStatus[l.status] ?? 0) + 1
    }

    // Projects stats
    const totalProjects = (projects ?? []).length
    const activeProjects = (projects ?? []).filter(p => p.status === 'active').length
    const completedProjects = (projects ?? []).filter(p => p.status === 'completed').length

    // Tasks stats
    const totalTasks = (tasks ?? []).length
    const doneTasks = (tasks ?? []).filter(t => t.status === 'done').length

    // Finance
    const income = (finance ?? []).filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount_egp), 0)
    const expense = (finance ?? []).filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount_egp), 0)

    return NextResponse.json({
      report: {
        leads: {
          total: (allLeads ?? []).length,
          by_status: leadsByStatus,
          this_month: (leadsThisMonth ?? []).length,
        },
        projects: {
          total: totalProjects,
          active: activeProjects,
          completed: completedProjects,
          completion_rate: totalProjects ? Math.round((completedProjects / totalProjects) * 100) : 0,
        },
        tasks: {
          total: totalTasks,
          done: doneTasks,
          overdue: (overdueTasks ?? []).length,
          completion_rate: totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0,
        },
        finance: {
          income, expense, net: income - expense,
          transactions: (finance ?? []).length,
        },
        agents: {
          executions: (agents ?? []).length,
          pending_approvals: pendingApprovals ?? 0,
        },
        generated_at: new Date().toISOString(),
      }
    })
  } catch (err: unknown) {
    console.error('Reports error:', err)
    return NextResponse.json({ report: null, error: 'Failed to generate report' })
  }
}
