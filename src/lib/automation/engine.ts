import 'server-only'

import { createHash } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { stableStringify } from '@/lib/utils'
import { getLeadFollowUpCutoff, getLeadFollowUpEventKey } from './rules'

const SCHEDULE_NAME = 'company-automation-hourly'
const STALE_HOURS = 72
const MAX_LEADS = 25
const MAX_APPROVALS = 50
const LOOKBACK_DAYS = 30

type Member = { user_id: string; role: 'owner' | 'admin' | 'member' }
type Lead = {
  id: string
  business_name: string
  status: string
  last_contacted_at: string
  assigned_to: string | null
  is_blocked: boolean
}
type Decision = { decided_by: string; decided_at: string }
type ApprovedAction = {
  id: string
  organization_id: string
  parameters: Record<string, unknown>
  parameters_hash: string
  decisions: Decision[] | null
}

export interface AutomationRunSummary {
  runKey: string
  organizationsProcessed: number
  organizationsFailed: number
  leadsScanned: number
  proposalsCreated: number
  tasksCreated: number
  skippedAsDuplicate: number
}

function cairoHourKey(value: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(value)
  const get = (type: string) => parts.find(part => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}-${get('hour')}`
}

function cairoDateAfterDays(days: number, now: Date): string {
  const future = new Date(now.getTime() + days * 24 * 60 * 60 * 1000)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(future)
  const get = (type: string) => parts.find(part => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

function hashParameters(parameters: Record<string, unknown>): string {
  return createHash('sha256').update(stableStringify(parameters)).digest('hex')
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}

async function markRunFailed(
  admin: ReturnType<typeof createAdminClient>,
  organizationId: string,
  runKey: string,
  error: unknown
) {
  const message = error instanceof Error ? error.message : 'automation_run_failed'
  await admin.from('automation_runs')
    .update({
      status: 'failed',
      error_message: message.slice(0, 500),
      completed_at: new Date().toISOString(),
    })
    .eq('organization_id', organizationId)
    .eq('run_key', runKey)
}

async function ensureEvent(
  admin: ReturnType<typeof createAdminClient>,
  organizationId: string,
  eventKey: string,
  lead: Lead
) {
  const { data: inserted, error: insertError } = await admin
    .from('automation_events')
    .insert({
      organization_id: organizationId,
      event_key: eventKey,
      event_type: 'lead_follow_up_overdue',
      subject_id: lead.id,
      details: {
        business_name: lead.business_name,
        lead_status: lead.status,
        last_contacted_at: lead.last_contacted_at,
        detected_after_hours: STALE_HOURS,
      },
      status: 'detected',
    })
    .select('id,approval_request_id,status')
    .maybeSingle()

  if (!insertError && inserted) return inserted
  if (insertError?.code !== '23505') {
    throw new Error(insertError?.message ?? 'automation_event_insert_failed')
  }

  const { data: existing, error: readError } = await admin
    .from('automation_events')
    .select('id,approval_request_id,status')
    .eq('organization_id', organizationId)
    .eq('event_key', eventKey)
    .maybeSingle()

  if (readError) throw new Error(readError.message)
  return existing
}

async function createFollowUpApproval(
  admin: ReturnType<typeof createAdminClient>,
  organizationId: string,
  ownerId: string,
  memberIds: Set<string>,
  lead: Lead,
  eventKey: string,
  eventId: string,
  now: Date
): Promise<boolean> {
  const assigneeId = lead.assigned_to && memberIds.has(lead.assigned_to)
    ? lead.assigned_to
    : ownerId

  const parameters: Record<string, unknown> = {
    action: 'create_task',
    source: 'scheduled_automation',
    event_key: eventKey,
    payload: {
      title: `متابعة العميل: ${lead.business_name}`,
      description: `مهمة متابعة داخلية بعد مرور 72 ساعة على آخر تواصل مسجل. راجع سجل العميل وحدد الخطوة المناسبة. لا يتم إرسال أي رسالة تلقائيًا.`,
      priority: 'high',
      due_date: cairoDateAfterDays(2, now),
      assigned_to: assigneeId,
      project_id: null,
    },
  }

  const { data: approval, error: approvalError } = await admin
    .from('approval_requests')
    .insert({
      organization_id: organizationId,
      initiated_by: ownerId,
      action_type: 'create_task',
      action_description: `اقتراح إنشاء مهمة لمتابعة العميل ${lead.business_name}`,
      parameters,
      parameters_hash: hashParameters(parameters),
      risk_level: 'low',
      reason: `لم يتم تسجيل متابعة لهذا العميل منذ أكثر من ${STALE_HOURS} ساعة. هذا اقتراح لمهمة داخلية فقط.`,
      expected_outcome: 'إنشاء مهمة متابعة داخلية بعد موافقة المالك أو المدير. لن يتم إرسال رسائل أو التواصل مع العميل.',
      status: 'pending',
      expires_at: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    })
    .select('id')
    .single()

  let approvalId = approval?.id as string | undefined

  // If a previous worker committed the approval but failed before linking it to
  // the event, the unique event-key index returns the already-created approval.
  if (approvalError?.code === '23505') {
    const { data: existingApproval, error: lookupError } = await admin
      .from('approval_requests')
      .select('id')
      .eq('organization_id', organizationId)
      .eq('action_type', 'create_task')
      .eq('parameters->>event_key', eventKey)
      .maybeSingle()

    if (lookupError) throw new Error(lookupError.message)
    approvalId = existingApproval?.id
  }

  if (!approvalId) {
    await admin.from('automation_events')
      .update({
        status: 'error',
        claim_expires_at: null,
        last_error: (approvalError?.message ?? 'approval_create_failed').slice(0, 500),
        updated_at: new Date().toISOString(),
      })
      .eq('id', eventId)
    return false
  }

  const { error: eventUpdateError } = await admin
    .from('automation_events')
    .update({
      status: 'approval_pending',
      approval_request_id: approvalId,
      claim_expires_at: null,
      last_error: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', eventId)

  if (eventUpdateError) {
    console.error('Automation event update failed after approval creation:', eventUpdateError.code)
  }
  return !approvalError || approvalError.code === '23505'
}

async function executeApprovedTasksForOrganization(
  admin: ReturnType<typeof createAdminClient>,
  organizationId: string
): Promise<number> {
  const lookback = new Date(Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const { data: approvals, error } = await admin
    .from('approval_requests')
    .select('id,organization_id,parameters,parameters_hash,decisions:approval_decisions(decided_by,decided_at)')
    .eq('organization_id', organizationId)
    .eq('action_type', 'create_task')
    .eq('status', 'approved')
    .gte('created_at', lookback)
    .order('created_at', { ascending: true })
    .limit(MAX_APPROVALS)

  if (error) throw new Error(error.message)
  if (!approvals?.length) return 0

  const { data: existingEffects, error: effectsError } = await admin
    .from('automation_task_effects')
    .select('approval_request_id')
    .eq('organization_id', organizationId)

  if (effectsError) throw new Error(effectsError.message)
  const completed = new Set((existingEffects ?? []).map(row => row.approval_request_id))
  let tasksCreated = 0

  for (const approval of approvals as ApprovedAction[]) {
    const parameters = asRecord(approval.parameters)
    if (parameters.action !== 'create_task' || completed.has(approval.id)) continue

    const decisions = [...(approval.decisions ?? [])]
      .sort((a, b) => new Date(b.decided_at).getTime() - new Date(a.decided_at).getTime())
    const approverId = decisions[0]?.decided_by
    if (!approverId) {
      console.error('Approved task has no decision actor:', approval.id)
      continue
    }

    const { data, error: executionError } = await admin.rpc('execute_approved_create_task', {
      p_approval_request_id: approval.id,
      p_expected_parameters_hash: approval.parameters_hash,
      p_approver_id: approverId,
    })

    if (executionError) {
      console.error('Approved task execution RPC failed:', approval.id, executionError.code)
      continue
    }

    const row = Array.isArray(data) ? data[0] : data
    if (row?.status === 'completed' && row.task_id) {
      if (row.message === 'task_created') tasksCreated += 1

      await admin.from('automation_events')
        .update({
          status: 'completed',
          last_error: null,
          updated_at: new Date().toISOString(),
        })
        .eq('organization_id', organizationId)
        .eq('approval_request_id', approval.id)

      await admin.from('audit_logs').insert({
        organization_id: organizationId,
        actor_id: approverId,
        action: 'approval_action_executed',
        resource_type: 'task',
        resource_id: row.task_id,
        metadata: {
          approval_request_id: approval.id,
          action_type: 'create_task',
          source: parameters.source ?? 'manual_approval',
        },
      })
    } else if (row?.status === 'failed') {
      await admin.from('automation_events')
        .update({
          last_error: String(row.message ?? 'task_execution_failed').slice(0, 500),
          updated_at: new Date().toISOString(),
        })
        .eq('organization_id', organizationId)
        .eq('approval_request_id', approval.id)
    }
  }

  return tasksCreated
}

export async function runHourlyAutomation(executionId?: string): Promise<AutomationRunSummary> {
  const admin = createAdminClient()
  const now = new Date()
  const runKey = cairoHourKey(now)
  const cutoff = getLeadFollowUpCutoff(now, STALE_HOURS).toISOString()
  const summary: AutomationRunSummary = {
    runKey,
    organizationsProcessed: 0,
    organizationsFailed: 0,
    leadsScanned: 0,
    proposalsCreated: 0,
    tasksCreated: 0,
    skippedAsDuplicate: 0,
  }

  const { data: organizations, error: organizationsError } = await admin
    .from('organizations')
    .select('id,name')
    .order('created_at', { ascending: true })
    .limit(200)

  if (organizationsError) throw new Error(organizationsError.message)

  for (const organization of organizations ?? []) {
    const organizationId = organization.id as string
    const { data: existingRun, error: existingRunError } = await admin
      .from('automation_runs')
      .select('id,status')
      .eq('organization_id', organizationId)
      .eq('run_key', runKey)
      .maybeSingle()

    if (existingRunError) {
      summary.organizationsFailed += 1
      console.error('Could not inspect automation run:', organizationId, existingRunError.code)
      continue
    }
    if (existingRun?.status === 'completed') {
      summary.organizationsProcessed += 1
      continue
    }

    const { error: startError } = await admin.from('automation_runs').upsert({
      organization_id: organizationId,
      run_key: runKey,
      schedule_name: SCHEDULE_NAME,
      status: 'running',
      error_message: null,
      started_at: now.toISOString(),
      completed_at: null,
    }, { onConflict: 'organization_id,run_key' })

    if (startError) {
      summary.organizationsFailed += 1
      console.error('Could not start automation run:', organizationId, startError.code)
      continue
    }

    try {
      const { data: members, error: membersError } = await admin
        .from('organization_members')
        .select('user_id,role')
        .eq('organization_id', organizationId)
        .order('joined_at', { ascending: true })

      if (membersError) throw new Error(membersError.message)
      const orgMembers = (members ?? []) as Member[]
      const ownerId = orgMembers.find(member => member.role === 'owner')?.user_id
        ?? orgMembers[0]?.user_id

      if (!ownerId) throw new Error('organization_has_no_owner_or_admin')
      const memberIds = new Set(orgMembers.map(member => member.user_id))

      const { data: leads, error: leadsError } = await admin
        .from('leads')
        .select('id,business_name,status,last_contacted_at,assigned_to,is_blocked')
        .eq('organization_id', organizationId)
        .eq('is_blocked', false)
        .is('deleted_at', null)
        .in('status', ['CONTACTED', 'REPLIED', 'INTERESTED', 'MEETING_REQUESTED', 'PROPOSAL_SENT', 'NEGOTIATION', 'FOLLOW_UP_LATER'])
        .lt('last_contacted_at', cutoff)
        .order('last_contacted_at', { ascending: true })
        .limit(MAX_LEADS)

      if (leadsError) throw new Error(leadsError.message)
      summary.leadsScanned += leads?.length ?? 0
      let organizationProposals = 0

      for (const lead of (leads ?? []) as Lead[]) {
        const eventKey = getLeadFollowUpEventKey(lead)
        if (!eventKey) continue

        const event = await ensureEvent(admin, organizationId, eventKey, lead)
        if (!event) throw new Error('automation_event_not_available')
        if (event.approval_request_id || ['approval_pending', 'completed', 'dismissed'].includes(event.status)) {
          summary.skippedAsDuplicate += 1
          continue
        }

        const { data: claimedId, error: claimError } = await admin.rpc('claim_automation_event', {
          p_organization_id: organizationId,
          p_event_key: eventKey,
        })

        if (claimError) throw new Error(claimError.message)
        const eventId = typeof claimedId === 'string' ? claimedId : null
        if (!eventId) {
          summary.skippedAsDuplicate += 1
          continue
        }

        const created = await createFollowUpApproval(
          admin, organizationId, ownerId, memberIds, lead, eventKey, eventId, now
        )
        if (created) {
          summary.proposalsCreated += 1
          organizationProposals += 1
        }
      }

      const createdTasks = await executeApprovedTasksForOrganization(admin, organizationId)
      summary.tasksCreated += createdTasks

      const { error: finishError } = await admin
        .from('automation_runs')
        .update({
          status: 'completed',
          leads_scanned: leads?.length ?? 0,
          proposals_created: organizationProposals,
          tasks_created: createdTasks,
          error_message: null,
          completed_at: new Date().toISOString(),
        })
        .eq('organization_id', organizationId)
        .eq('run_key', runKey)

      if (finishError) throw new Error(finishError.message)
      summary.organizationsProcessed += 1
    } catch (error) {
      summary.organizationsFailed += 1
      console.error('Company automation failed for organization:', organizationId, error)
      await markRunFailed(admin, organizationId, runKey, error)
    }
  }

  if (executionId) {
    console.info('MAGIXA automation schedule completed:', { executionId, ...summary })
  }
  return summary
}
