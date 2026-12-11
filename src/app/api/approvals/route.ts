import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'
import { stableStringify } from '@/lib/utils'
import { z } from 'zod'
import { createHash } from 'crypto'

const createApprovalSchema = z.object({
  agent_id: z.string().uuid().optional(),
  action_type: z.string().min(2).max(100),
  action_description: z.string().min(5).max(500),
  parameters: z.record(z.string(), z.unknown()).default({}),
  risk_level: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  reason: z.string().min(5).max(500),
  expected_outcome: z.string().min(5).max(500),
  external_service: z.string().max(100).optional(),
  expires_in_hours: z.number().min(1).max(168).optional(),
})

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ approvals: [] })

  const { data, error } = await supabase
    .from('approval_requests')
    .select(`*, decisions:approval_decisions(*), action_execution:approval_action_executions(*)`)
    .eq('organization_id', orgId)
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) return NextResponse.json({ error: 'Unable to load approvals' }, { status: 500 })
  return NextResponse.json({ approvals: data ?? [] })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'No organization found' }, { status: 403 })

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = createApprovalSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })

  const { expires_in_hours, ...rest } = parsed.data

  // Hash the parameters so we can detect tampering later
  const paramsHash = createHash('sha256').update(stableStringify(rest.parameters)).digest('hex')

  const expiresAt = expires_in_hours
    ? new Date(Date.now() + expires_in_hours * 3600_000).toISOString()
    : undefined

  const { data, error } = await supabase
    .from('approval_requests')
    .insert({
      ...rest,
      organization_id: orgId,
      initiated_by: user.id,
      parameters_hash: paramsHash,
      status: 'pending',
      expires_at: expiresAt,
    })
    .select()
    .single()

  if (error) return NextResponse.json({ error: 'Unable to create approval request' }, { status: 500 })

  await writeAuditLog(supabase, orgId, user.id, 'create', 'approval_request', data.id, {
    action_type: data.action_type, risk_level: data.risk_level,
  })

  return NextResponse.json({ approval: data }, { status: 201 })
}
