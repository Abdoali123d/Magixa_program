import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'

const platformSchema = z.enum([
  'فيسبوك',
  'إنستغرام',
  'لينكدإن',
  'تيك توك',
  'واتساب',
  'عضوي / محتوى',
  'متعدد',
])

const campaignSchema = z.object({
  name: z.string().trim().min(2).max(200),
  objective: z.string().max(200).optional().nullable(),
  platform: platformSchema,
  status: z.enum(['draft', 'active', 'paused', 'ended']).default('draft'),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
}).superRefine((value, ctx) => {
  if (value.start_date && value.end_date && value.end_date < value.start_date) {
    ctx.addIssue({
      code: 'custom',
      path: ['end_date'],
      message: 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية.',
    })
  }
})

export async function GET() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  const { data, error } = await supabase
    .from('marketing_campaigns')
    .select('id, name, objective, platform, status, start_date, end_date, notes, created_at, updated_at, created_by')
    .eq('organization_id', organizationId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Marketing campaign list failed:', error.code)
    return NextResponse.json({ error: 'تعذر تحميل الحملات التسويقية.' }, { status: 503 })
  }

  return NextResponse.json({ campaigns: data ?? [] })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = campaignSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })
  }

  const { data, error } = await supabase
    .from('marketing_campaigns')
    .insert({
      ...parsed.data,
      organization_id: organizationId,
      created_by: user.id,
    })
    .select('id, name, objective, platform, status, start_date, end_date, notes, created_at, updated_at, created_by')
    .single()

  if (error || !data) {
    console.error('Marketing campaign create failed:', error?.code)
    return NextResponse.json({ error: 'تعذر حفظ الحملة. تحقق من البيانات وحاول مرة أخرى.' }, { status: 503 })
  }

  await writeAuditLog(supabase, organizationId, user.id, 'create', 'marketing_campaign', data.id, {
    name: data.name,
    platform: data.platform,
  })

  return NextResponse.json({ campaign: data }, { status: 201 })
}
