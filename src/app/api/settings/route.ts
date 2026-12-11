import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'
import { z } from 'zod'

const updateSchema = z.object({
  name: z.string().min(2).max(200).optional(),
  website: z.string().url().optional().or(z.literal('')),
  industry: z.string().max(100).optional(),
  timezone: z.string().max(50).optional(),
  default_lang: z.enum(['ar', 'en']).optional(),
})

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'No organization' }, { status: 404 })

  const { data, error } = await supabase.from('organizations')
    .select('id, name, logo_url, website, industry, timezone, default_lang, created_at, updated_at')
    .eq('id', orgId)
    .single()

  if (error || !data) {
    console.error('Organization settings read failed:', error?.code ?? 'missing_record')
    return NextResponse.json({ error: 'Unable to load organization settings' }, { status: 500 })
  }

  return NextResponse.json(
    { organization: data },
    { headers: { 'Cache-Control': 'private, no-store' } }
  )
}

export async function PATCH(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'No organization' }, { status: 403 })

  // Only owner/admin
  const { data: member } = await supabase.from('organization_members').select('role').eq('organization_id', orgId).eq('user_id', user.id).single()
  const m = member as { role: string } | null
  if (!m || !['owner', 'admin'].includes(m.role)) return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })

  const { data, error } = await supabase.from('organizations')
    .update(parsed.data)
    .eq('id', orgId)
    .select('id, name, logo_url, website, industry, timezone, default_lang, created_at, updated_at')
    .single()
  if (error || !data) {
    console.error('Organization settings update failed:', error?.code ?? 'missing_record')
    return NextResponse.json({ error: 'Unable to update organization settings' }, { status: 500 })
  }

  await writeAuditLog(supabase, orgId, user.id, 'update', 'organization', orgId, parsed.data as Record<string, unknown>)
  return NextResponse.json(
    { organization: data },
    { headers: { 'Cache-Control': 'private, no-store' } }
  )
}
