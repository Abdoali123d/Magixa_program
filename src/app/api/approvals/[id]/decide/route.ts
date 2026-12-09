import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'
import { z } from 'zod'
import { createHash } from 'crypto'

const decideSchema = z.object({
  decision: z.enum(['approved', 'rejected', 'changes_requested']),
  notes: z.string().max(1000).optional(),
})

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // Only admins/owners can decide on approvals
  const { data: member } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', orgId)
    .eq('user_id', user.id)
    .single()
  const memberRecord = member as { role: string } | null
  if (!memberRecord || !['owner', 'admin'].includes(memberRecord.role)) {
    return NextResponse.json({ error: 'Only admins can decide on approvals' }, { status: 403 })
  }

  // Load the approval request
  const { data: approval } = await supabase
    .from('approval_requests')
    .select('*')
    .eq('id', id)
    .eq('organization_id', orgId)
    .single()

  if (!approval) return NextResponse.json({ error: 'Approval not found' }, { status: 404 })
  if (approval.status !== 'pending') return NextResponse.json({ error: 'Approval is no longer pending' }, { status: 409 })

  // Check expiry
  if (approval.expires_at && new Date(approval.expires_at) < new Date()) {
    await supabase.from('approval_requests').update({ status: 'expired' }).eq('id', id)
    return NextResponse.json({ error: 'Approval has expired' }, { status: 410 })
  }

  // ── CRITICAL: Verify parameters hash has not changed ──────────────────────
  const currentHash = createHash('sha256').update(JSON.stringify(approval.parameters)).digest('hex')
  if (currentHash !== approval.parameters_hash) {
    return NextResponse.json({
      error: 'Parameter integrity check failed — the action parameters may have been modified. This approval is invalid.',
    }, { status: 409 })
  }

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = decideSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })

  // Record decision
  const { data: decision, error: decisionError } = await supabase
    .from('approval_decisions')
    .insert({
      approval_request_id: id,
      decided_by: user.id,
      decision: parsed.data.decision,
      notes: parsed.data.notes,
    })
    .select()
    .single()

  if (decisionError) return NextResponse.json({ error: decisionError.message }, { status: 500 })

  // Update approval status
  const newStatus = parsed.data.decision === 'approved' ? 'approved'
    : parsed.data.decision === 'rejected' ? 'rejected'
    : 'changes_requested'

  await supabase.from('approval_requests').update({ status: newStatus }).eq('id', id)

  await writeAuditLog(supabase, orgId, user.id, `approval_${parsed.data.decision}`, 'approval_request', id, {
    decision: parsed.data.decision, notes: parsed.data.notes,
  })

  return NextResponse.json({ decision, status: newStatus })
}
