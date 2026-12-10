import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId } from '@/lib/db'

export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ report: null })

  const { data: membership, error: membershipError } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', orgId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (membershipError) {
    return NextResponse.json({ error: 'تعذر التحقق من صلاحيات التقرير.' }, { status: 503 })
  }

  const canViewFinance = membership?.role === 'owner' || membership?.role === 'admin'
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
      leadsResult,
      leadsThisMonthResult,
      projectsResult,
      tasksResult,
      overdueTasksResult,
      agentsResult,
      approvalsResult,
    ] = await Promise.all([
      inPeriod(supabase.from('leads').select('status').eq('organization_id', orgId).is('deleted_at', null)),
      supabase.from('leads').select('id').eq('organization_id', orgId).is('deleted_at', null).gte('created_at', monthStart),
      inPeriod(supabase.from('projects').select('status').eq('organization_id', orgId).is('deleted_at', null)),
      inPeriod(supabase.from('tasks').select('status').eq('organization_id', orgId).is('deleted_at', null)),
      supabase.from('tasks').select('id').eq('organization_id', orgId).is('deleted_at', null).not('status', 'in', '("done","cancelled")').lt('due_date', today),
      inPeriod(supabase.from('agent_executions').select('status').eq('organization_id', orgId)),
      supabase.from('approval_requests').select('*', { count: 'exact', head: true }).eq('organization_id', orgId).eq('status', 'pending'),
    ])

    const queryError = [
      leadsResult.error,
      leadsThisMonthResult.error,
      projectsResult.error,
      tasksResult.error,
      overdueTasksResult.error,
      agentsResult.error,
      approvalsResult.error,
    ].find(Boolean)

    if (queryError) {
      console.error('Reports query failed:', queryError)
      return NextResponse.json({ error: 'تعذر تحميل بيانات التقرير كاملة.' }, { status: 503 })
    }

    let finance: { type: string; amount_egp: number | string }[] | null = null
    if (canViewFinance) {
      const financeResult = await inPeriod(
        supabase.from('financial_transactions')
          .select('type, amount_egp')
          .eq('organization_id', orgId)
      )
      if (financeResult.error) {
        console.error('Reports finance query failed:', financeResult.error)
        return NextResponse.json({ error: 'تعذر تحميل البيانات المالية.' }, { status: 503 })
      }
      finance = financeResult.data ?? []
    }

    const allLeads = leadsResult.data ?? []
    const leadsThisMonth = leadsThisMonthResult.data ?? []
    const projects = projectsResult.data ?? []
    const tasks = tasksResult.data ?? []
    const overdueTasks = overdueTasksResult.data ?? []
    const agents = agentsResult.data ?? []
    const pendingApprovals = approvalsResult.count ?? 0

    const leadsByStatus: Record<string, number> = {}
    for (const lead of allLeads) {
      leadsByStatus[lead.status] = (leadsByStatus[lead.status] ?? 0) + 1
    }

    const totalProjects = projects.length
    const activeProjects = projects.filter(project => project.status === 'active').length
    const completedProjects = projects.filter(project => project.status === 'completed').length
    const totalTasks = tasks.length
    const doneTasks = tasks.filter(task => task.status === 'done').length

    const income = (finance ?? []).filter(tx => tx.type === 'income').reduce((sum, tx) => sum + Number(tx.amount_egp), 0)
    const expense = (finance ?? []).filter(tx => tx.type === 'expense').reduce((sum, tx) => sum + Number(tx.amount_egp), 0)

    return NextResponse.json({
      report: {
        leads: {
          total: allLeads.length,
          by_status: leadsByStatus,
          this_month: leadsThisMonth.length,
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
          overdue: overdueTasks.length,
          completion_rate: totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0,
        },
        finance: canViewFinance ? {
          income, expense, net: income - expense,
          transactions: finance?.length ?? 0,
        } : null,
        finance_access: canViewFinance,
        agents: {
          executions: agents.length,
          pending_approvals: pendingApprovals,
        },
        generated_at: new Date().toISOString(),
      }
    })

  } catch (err: unknown) {
    console.error('Reports error:', err)
    return NextResponse.json({ error: 'تعذر إنشاء التقرير حاليًا.' }, { status: 503 })
  }
}
