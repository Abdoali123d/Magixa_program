import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId } from '@/lib/db'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  const { data: membership, error: membershipError } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', orgId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (membershipError || !membership || !['owner', 'admin'].includes(membership.role)) {
    return NextResponse.json({ error: 'Owner or admin permission required' }, { status: 403 })
  }

  // Never return credential-bearing metadata or provider error payloads to the browser.
  const { data, error } = await supabase
    .from('integrations')
    .select('id, service_name, display_name, status, last_tested_at')
    .eq('organization_id', orgId)

  if (error) return NextResponse.json({ error: 'Unable to load integrations' }, { status: 500 })
  return NextResponse.json({ integrations: data ?? [] })
}
