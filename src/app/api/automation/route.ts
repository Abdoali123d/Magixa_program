import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId } from '@/lib/db'

export async function GET() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  const { data: membership, error: membershipError } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', organizationId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (membershipError || !membership) {
    return NextResponse.json({ error: 'Unable to verify organization membership' }, { status: 403 })
  }
  if (!['owner', 'admin'].includes(membership.role)) {
    return NextResponse.json({ error: 'Owner or admin permission required' }, { status: 403 })
  }

  const [runsResult, eventsResult, executionsResult] = await Promise.all([
    supabase.from('automation_runs')
      .select('id,run_key,schedule_name,status,leads_scanned,proposals_created,tasks_created,error_message,started_at,completed_at')
      .eq('organization_id', organizationId)
      .order('started_at', { ascending: false })
      .limit(20),
    supabase.from('automation_events')
      .select('id,event_type,event_key,subject_id,details,status,approval_request_id,last_error,created_at,updated_at')
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false })
      .limit(40),
    supabase.from('approval_action_executions')
      .select('id,approval_request_id,action_type,status,attempts,result,error_message,started_at,completed_at')
      .eq('organization_id', organizationId)
      .order('started_at', { ascending: false })
      .limit(20),
  ])

  const failed = [runsResult.error, eventsResult.error, executionsResult.error].find(Boolean)
  if (failed) {
    console.error('Automation dashboard query failed:', failed.code)
    return NextResponse.json({ error: 'Unable to load automation activity' }, { status: 500 })
  }

  return NextResponse.json({
    runs: runsResult.data ?? [],
    events: eventsResult.data ?? [],
    actionExecutions: executionsResult.data ?? [],
    generatedAt: new Date().toISOString(),
  }, { headers: { 'Cache-Control': 'no-store' } })
}
