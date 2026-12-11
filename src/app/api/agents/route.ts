import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { resolveOrgId, writeAuditLog } from '@/lib/db'

const statusSchema = z.object({
  agent_id: z.string().uuid(),
  status: z.enum(['active', 'disabled']),
})

async function getMembership(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, organizationId: string) {
  const { data, error } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', organizationId)
    .eq('user_id', userId)
    .maybeSingle()

  if (error || !data) return null
  return data.role
}

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  const role = await getMembership(supabase, user.id, organizationId)
  if (!role) return NextResponse.json({ error: 'Organization membership could not be verified' }, { status: 403 })

  let admin
  try {
    admin = createAdminClient()
  } catch {
    return NextResponse.json({ error: 'Agent registry service is not configured' }, { status: 503 })
  }

  const { data: agents, error: agentsError } = await admin
    .from('agents')
    .select('id,name,slug,description,permission_level,status,last_active_at')
    .eq('organization_id', organizationId)
    .order('name', { ascending: true })

  if (agentsError) return NextResponse.json({ error: 'Unable to load agent registry' }, { status: 500 })

  let historyQuery = admin
    .from('agent_executions')
    .select('id,agent_id,initiated_by,status,input,error_message,tokens_used,started_at,completed_at')
    .eq('organization_id', organizationId)
    .order('started_at', { ascending: false })
    .limit(25)

  const canManage = role === 'owner' || role === 'admin'
  if (!canManage) historyQuery = historyQuery.eq('initiated_by', user.id)

  const { data: history, error: historyError } = await historyQuery
  if (historyError) return NextResponse.json({ error: 'Unable to load agent execution history' }, { status: 500 })

  const agentNames = new Map((agents ?? []).map(agent => [agent.id, agent.name]))
  return NextResponse.json({
    agents: agents ?? [],
    history: (history ?? []).map(execution => ({
      ...execution,
      agent_name: agentNames.get(execution.agent_id) ?? 'وكيل غير معروف',
    })),
    canManage,
  })
}

export async function PATCH(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  const role = await getMembership(supabase, user.id, organizationId)
  if (role !== 'owner' && role !== 'admin') {
    return NextResponse.json({ error: 'Owner or admin permission required' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = statusSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request', details: parsed.error.flatten() }, { status: 422 })
  }

  const { agent_id, status } = parsed.data
  const { data: agent, error } = await supabase
    .from('agents')
    .update({ status })
    .eq('id', agent_id)
    .eq('organization_id', organizationId)
    .select('id,name,slug,status')
    .maybeSingle()

  if (error) return NextResponse.json({ error: 'Unable to update agent status' }, { status: 500 })
  if (!agent) return NextResponse.json({ error: 'Agent not found or permission denied' }, { status: 404 })

  await writeAuditLog(
    supabase,
    organizationId,
    user.id,
    'agent.status_changed',
    'agent',
    agent.id,
    { agent_slug: agent.slug, status }
  )

  return NextResponse.json({ agent })
}
