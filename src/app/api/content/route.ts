import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'
import { z } from 'zod'

const createSchema = z.object({
  platform: z.enum(['facebook','instagram','linkedin','tiktok','threads']),
  language: z.enum(['ar','en']).default('ar'),
  status: z.enum(['draft','review','approved','scheduled','published','archived']).default('draft'),
  objective: z.string().max(200).optional(),
  hook: z.string().max(300).optional(),
  body: z.string().min(5).max(5000),
  caption: z.string().max(1000).optional(),
  cta: z.string().max(200).optional(),
  hashtags: z.array(z.string().max(50)).max(30).optional(),
  scheduled_at: z.string().optional(),
})

export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ items: [] })

  const url = new URL(request.url)
  const platform = url.searchParams.get('platform')
  const status = url.searchParams.get('status')

  let q = supabase.from('content_items').select('*').eq('organization_id', orgId).order('created_at', { ascending: false })
  if (platform) q = q.eq('platform', platform)
  if (status) q = q.eq('status', status)

  const { data, error } = await q
  if (error) return NextResponse.json({ items: [], note: error.message })
  return NextResponse.json({ items: data ?? [] })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'No organization' }, { status: 403 })

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = createSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })

  // This endpoint only stores drafts and review items. The separate approval
  // workflow is not yet connected to content status transitions.
  if (!['draft', 'review'].includes(parsed.data.status)) {
    return NextResponse.json({ error: 'Content approval and publishing are not available through this endpoint' }, { status: 403 })
  }

  const { data, error } = await supabase.from('content_items')
    .insert({ ...parsed.data, organization_id: orgId, created_by: user.id })
    .select().single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await writeAuditLog(supabase, orgId, user.id, 'create', 'content_item', data.id, { platform: data.platform, status: data.status })
  return NextResponse.json({ item: data }, { status: 201 })
}
