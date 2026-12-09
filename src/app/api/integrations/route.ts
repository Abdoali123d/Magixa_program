import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId } from '@/lib/db'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ integrations: [] })

  const { data, error } = await supabase
    .from('integrations')
    .select('id, service_name, display_name, status, metadata, last_tested_at, error_message')
    .eq('organization_id', orgId)

  if (error) return NextResponse.json({ integrations: [], note: error.message })
  return NextResponse.json({ integrations: data ?? [] })
}
