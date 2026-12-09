import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, getKnowledgeDocs, writeAuditLog } from '@/lib/db'
import { z } from 'zod'

const createDocSchema = z.object({
  title: z.string().min(2).max(300).trim(),
  content: z.string().min(10).max(100_000).trim(),
  category: z.string().max(100).optional(),
  tags: z.array(z.string().max(50)).max(20).optional(),
  is_confidential: z.boolean().default(false),
})

async function getMemberRole(
  supabase: Awaited<ReturnType<typeof createClient>>,
  orgId: string,
  userId: string
): Promise<string | null> {
  const { data } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', orgId)
    .eq('user_id', userId)
    .maybeSingle()
  return (data as { role?: string } | null)?.role ?? null
}

export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const role = await getMemberRole(supabase, orgId, user.id)
  const isAdmin = role !== null && ['owner', 'admin'].includes(role)

  const url = new URL(request.url)
  const search = url.searchParams.get('q') ?? ''

  const { data, error } = await getKnowledgeDocs(supabase, orgId, user.id, isAdmin)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  let docs = data ?? []
  if (search) {
    const q = search.toLowerCase()
    docs = docs.filter((d: { title: string; content: string; tags?: string[] }) =>
      d.title.toLowerCase().includes(q) ||
      d.content.toLowerCase().includes(q) ||
      (d.tags ?? []).some((t: string) => t.toLowerCase().includes(q))
    )
  }

  return NextResponse.json({ documents: docs })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = createDocSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })

  if (parsed.data.is_confidential) {
    const role = await getMemberRole(supabase, orgId, user.id)
    if (!role || !['owner', 'admin'].includes(role)) {
      return NextResponse.json({ error: 'Only admins can create confidential documents' }, { status: 403 })
    }
  }

  const { data, error } = await supabase
    .from('knowledge_documents')
    .insert({ ...parsed.data, organization_id: orgId, created_by: user.id })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await writeAuditLog(supabase, orgId, user.id, 'create', 'knowledge_document', data.id, { title: data.title })
  return NextResponse.json({ document: data }, { status: 201 })
}
