import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { resolveOrgId, writeAuditLog } from '@/lib/db'
import { stableStringify } from '@/lib/utils'
import { z } from 'zod'
import { createHash, timingSafeEqual } from 'crypto'

const decideSchema = z.object({
  decision: z.enum(['approved', 'rejected', 'changes_requested']),
  notes: z.string().max(1000).optional(),
})

function hashParameters(value: unknown, stable: boolean): Buffer {
  return createHash('sha256')
    .update(stable ? stableStringify(value) : JSON.stringify(value))
    .digest()
}

function matchesStoredHash(parameters: unknown, storedHash: string): boolean {
  const stored = Buffer.from(storedHash, 'hex')
  if (stored.length !== 32) return false

  return [hashParameters(parameters, true), hashParameters(parameters, false)].some((candidate) =>
    candidate.length === stored.length && timingSafeEqual(candidate, stored)
  )
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data: memberRow } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', orgId)
    .eq('user_id', user.id)
    .maybeSingle()

  const role = (memberRow as { role?: string } | null)?.role
  if (!role || !['owner', 'admin'].includes(role)) {
    return NextResponse.json({ error: 'Only admins can decide on approvals' }, { status: 403 })
  }

  const { data: approval, error: approvalError } = await supabase
    .from('approval_requests')
    .select('id, action_type, status, expires_at, parameters, parameters_hash')
    .eq('id', id)
    .eq('organization_id', orgId)
    .maybeSingle()

  if (approvalError) return NextResponse.json({ error: 'Unable to load approval' }, { status: 500 })
  if (!approval) return NextResponse.json({ error: 'Approval not found' }, { status: 404 })
  if (approval.status !== 'pending') return NextResponse.json({ error: 'Approval is no longer pending' }, { status: 409 })

  if (approval.expires_at && new Date(approval.expires_at).getTime() <= Date.now()) {
    return NextResponse.json({ error: 'Approval has expired' }, { status: 410 })
  }

  if (!matchesStoredHash(approval.parameters, approval.parameters_hash)) {
    return NextResponse.json({
      error: 'Parameter integrity check failed — parameters may have changed. This approval is invalid.',
    }, { status: 409 })
  }

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = decideSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })

  const { data: rows, error: decisionError } = await supabase.rpc('decide_approval_request', {
    p_approval_request_id: id,
    p_decision: parsed.data.decision,
    p_notes: parsed.data.notes ?? null,
    p_expected_parameters_hash: approval.parameters_hash,
  })

  if (decisionError) {
    if (decisionError.message.includes('approval_not_pending_expired_or_changed')) {
      return NextResponse.json({ error: 'Approval expired, changed, or was already decided' }, { status: 409 })
    }
    if (decisionError.code === '42501') {
      return NextResponse.json({ error: 'Only admins can decide on approvals' }, { status: 403 })
    }
    console.error('Approval decision RPC failed:', decisionError.code)
    return NextResponse.json({ error: 'Unable to record approval decision' }, { status: 500 })
  }

  const result = Array.isArray(rows) ? rows[0] : rows
  if (!result?.decision_id || !result?.status) {
    return NextResponse.json({ error: 'Approval decision returned an invalid result' }, { status: 500 })
  }

  await writeAuditLog(supabase, orgId, user.id, `approval_${parsed.data.decision}`, 'approval_request', id, {
    decision: parsed.data.decision,
    notes: parsed.data.notes,
  })

  let actionExecution: { status: string; task_id?: string | null; message?: string } | null = null
  if (parsed.data.decision === 'approved' && approval.action_type === 'create_task') {
    try {
      const admin = createAdminClient()
      const { data, error } = await admin.rpc('execute_approved_create_task', {
        p_approval_request_id: id,
        p_expected_parameters_hash: approval.parameters_hash,
        p_approver_id: user.id,
      })

      if (error) throw error
      const execution = Array.isArray(data) ? data[0] : data
      actionExecution = {
        status: execution?.status ?? 'pending',
        task_id: execution?.task_id ?? null,
        message: execution?.message ?? 'execution_result_unavailable',
      }
    } catch (error) {
      console.error('Immediate approved task execution failed; scheduled retry will pick it up:', error)
      actionExecution = {
        status: 'pending',
        message: 'تعذّر التنفيذ الفوري؛ سيعيد محرك الأتمتة المحاولة تلقائيًا.',
      }
    }
  }

  return NextResponse.json({
    decision: { id: result.decision_id },
    status: result.status,
    actionExecution,
  })
}
