/**
 * MAGIXA AI — Database Access Layer
 *
 * All DB operations go through here so that:
 * 1. Auth is always checked before data access.
 * 2. org-level scoping is enforced in one place.
 * 3. Audit logging is centralised.
 *
 * NOTE on Supabase joins: We avoid explicit FK hints (table!fkey_name)
 * because they depend on internal constraint names that may differ.
 * We use simple column selects and join by convention where safe.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { getUniqueOrganizationId } from '@/lib/org-membership'

// ── Org resolution ────────────────────────────────────────────
export async function resolveOrgId(
  supabase: SupabaseClient,
  userId: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from('organization_members')
    .select('organization_id')
    .eq('user_id', userId)
    .limit(2)

  // Fail closed if the account has ambiguous memberships or the lookup fails.
  // Migration 014 enforces one membership; this protects existing deployments
  // until that migration is safely adopted.
  if (error) return null
  return getUniqueOrganizationId(data ?? [])
}

// ── Projects ──────────────────────────────────────────────────
export async function getProjects(supabase: SupabaseClient, orgId: string) {
  return supabase
    .from('projects')
    .select('*, customers(company_name), tasks(id, status)')
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
}

export async function getProjectById(
  supabase: SupabaseClient,
  orgId: string,
  id: string
) {
  return supabase
    .from('projects')
    .select('*, customers(id, company_name), tasks(*)')
    .eq('organization_id', orgId)
    .eq('id', id)
    .is('deleted_at', null)
    .single()
}

// ── Tasks ─────────────────────────────────────────────────────
export async function getTasks(
  supabase: SupabaseClient,
  orgId: string,
  projectId?: string
) {
  // Simple select — no FK-hint join to avoid constraint name issues
  let q = supabase
    .from('tasks')
    .select('*')
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  if (projectId) q = q.eq('project_id', projectId)
  return q
}

// ── Finance ───────────────────────────────────────────────────
export async function getTransactions(supabase: SupabaseClient, orgId: string) {
  return supabase
    .from('financial_transactions')
    .select('*, project:projects(name)')
    .eq('organization_id', orgId)
    .order('transaction_date', { ascending: false })
}

export async function getFinanceSummary(supabase: SupabaseClient, orgId: string) {
  const { data, error } = await supabase
    .from('financial_transactions')
    .select('type, amount_egp')
    .eq('organization_id', orgId)

  if (error) throw error

  const income = (data ?? [])
    .filter(r => r.type === 'income')
    .reduce((s, r) => s + Number(r.amount_egp), 0)
  const expense = (data ?? [])
    .filter(r => r.type === 'expense')
    .reduce((s, r) => s + Number(r.amount_egp), 0)
  return { income, expense, net: income - expense }
}

// ── Knowledge ─────────────────────────────────────────────────
export async function getKnowledgeDocs(
  supabase: SupabaseClient,
  orgId: string,
  _userId: string,
  isAdmin: boolean
) {
  let q = supabase
    .from('knowledge_documents')
    .select('*')
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  if (!isAdmin) q = q.eq('is_confidential', false)
  return q
}

// ── Team ──────────────────────────────────────────────────────
export async function getTeamMembers(supabase: SupabaseClient, orgId: string) {
  // Two-query strategy: Supabase can't auto-join org_members → profiles
  // because user_id references auth.users not public.profiles
  const { data: members, error } = await supabase
    .from('organization_members')
    .select('id, user_id, role, joined_at, invited_by')
    .eq('organization_id', orgId)
    .order('joined_at', { ascending: true })

  if (error || !members?.length) return { data: members ?? [], error }

  const userIds = members.map(m => m.user_id).filter(Boolean)
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name, avatar_url, phone')
    .in('id', userIds)

  const profileMap = Object.fromEntries((profiles ?? []).map(p => [p.id, p]))

  return {
    data: members.map(m => ({
      ...m,
      profiles: profileMap[m.user_id] ?? { full_name: 'مستخدم', avatar_url: null, phone: null },
    })),
    error: null,
  }
}

// ── Customers ─────────────────────────────────────────────────
export async function getCustomers(supabase: SupabaseClient, orgId: string) {
  return supabase
    .from('customers')
    .select('*, contacts(id, full_name, is_primary)')
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
}

// ── Dashboard stats ───────────────────────────────────────────
export async function getDashboardStats(
  supabase: SupabaseClient,
  orgId: string,
  canViewFinance: boolean
) {
  const today = new Date().toISOString().split('T')[0]

  const [
    totalLeadsResult,
    qualifiedLeadsResult,
    activeCustomersResult,
    openOppsResult,
    pendingApprovalsResult,
    activeProjectsResult,
    overdueTasksResult,
    finance,
  ] = await Promise.all([
    supabase
      .from('leads')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', orgId)
      .is('deleted_at', null),
    supabase
      .from('leads')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', orgId)
      .in('status', ['QUALIFIED', 'INTERESTED', 'MEETING_REQUESTED', 'PROPOSAL_SENT', 'NEGOTIATION'])
      .is('deleted_at', null),
    supabase
      .from('customers')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', orgId)
      .is('deleted_at', null),
    supabase
      .from('sales_opportunities')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', orgId)
      .not('status', 'in', '("WON","LOST","NOT_INTERESTED")'),
    supabase
      .from('approval_requests')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', orgId)
      .eq('status', 'pending'),
    supabase
      .from('projects')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', orgId)
      .eq('status', 'active')
      .is('deleted_at', null),
    supabase
      .from('tasks')
      .select('*', { count: 'exact', head: true })
      .eq('organization_id', orgId)
      .not('status', 'in', '("done","cancelled")')
      .lt('due_date', today)
      .is('deleted_at', null),
    canViewFinance ? getFinanceSummary(supabase, orgId) : Promise.resolve(null),
  ])

  const queryError = [
    totalLeadsResult.error,
    qualifiedLeadsResult.error,
    activeCustomersResult.error,
    openOppsResult.error,
    pendingApprovalsResult.error,
    activeProjectsResult.error,
    overdueTasksResult.error,
  ].find(Boolean)

  if (queryError) throw queryError

  return {
    total_leads: totalLeadsResult.count ?? 0,
    qualified_leads: qualifiedLeadsResult.count ?? 0,
    active_customers: activeCustomersResult.count ?? 0,
    open_opportunities: openOppsResult.count ?? 0,
    pending_approvals: pendingApprovalsResult.count ?? 0,
    active_projects: activeProjectsResult.count ?? 0,
    overdue_tasks: overdueTasksResult.count ?? 0,
    upcoming_deadlines: 0,
    recorded_revenue_egp: finance?.income ?? null,
    recorded_expenses_egp: finance?.expense ?? null,
    finance_access: canViewFinance,
  }
}

// ── Audit log ─────────────────────────────────────────────────
export async function writeAuditLog(
  supabase: SupabaseClient,
  orgId: string,
  actorId: string,
  action: string,
  resourceType: string,
  resourceId?: string,
  metadata?: Record<string, unknown>
) {
  await supabase.from('audit_logs').insert({
    organization_id: orgId,
    actor_id: actorId,
    action,
    resource_type: resourceType,
    resource_id: resourceId,
    metadata: metadata ?? {},
  })
}
