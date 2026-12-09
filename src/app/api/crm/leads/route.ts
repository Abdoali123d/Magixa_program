import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'
import { z } from 'zod'
import { normalizePhone, normalizeDomain } from '@/lib/utils'

const createLeadSchema = z.object({
  business_name: z.string().min(2).max(200).trim(),
  business_category: z.string().max(100).optional(),
  location: z.string().max(200).optional(),
  website: z.string().url().optional().or(z.literal('')),
  phone: z.string().max(20).optional(),
  email: z.string().email().optional().or(z.literal('')),
  source_url: z.string().url().optional().or(z.literal('')),
  potential_problem: z.string().max(500).optional(),
  suggested_service: z.string().max(200).optional(),
  notes: z.string().max(2000).optional(),
  confidence_score: z.number().min(0).max(100).optional(),
})

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ leads: [], note: 'No organization found' })

  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  if (error) {
    // Schema may not be applied yet
    console.error('Leads query error:', error.message)
    return NextResponse.json({ leads: [], note: 'Database schema may not be applied yet' })
  }

  return NextResponse.json({ leads: data ?? [] })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'No organization found' }, { status: 403 })

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = createLeadSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })

  const data = parsed.data

  // ── Duplicate detection ───────────────────────────────────────────────────
  const phoneNorm = data.phone ? normalizePhone(data.phone) : null
  const domainNorm = data.website ? normalizeDomain(data.website) : null
  const nameLower = data.business_name.toLowerCase().trim()

  // Build an OR filter to catch name or phone or domain duplicates
  const filters: string[] = [`business_name.ilike.${nameLower}`]
  if (phoneNorm) filters.push(`phone_normalized.eq.${phoneNorm}`)
  if (domainNorm) filters.push(`domain_normalized.eq.${domainNorm}`)

  const { data: existing } = await supabase
    .from('leads')
    .select('id, business_name, status, phone')
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .or(filters.join(','))

  if (existing && existing.length > 0) {
    return NextResponse.json({
      error: 'duplicate',
      message: 'يوجد عميل محتمل مشابه بالفعل. تأكد قبل الإضافة.',
      matches: existing,
    }, { status: 409 })
  }

  const { data: lead, error: insertError } = await supabase
    .from('leads')
    .insert({
      ...data,
      organization_id: orgId,
      status: 'NEW',
      is_blocked: false,
      phone_normalized: phoneNorm,
      domain_normalized: domainNorm,
      created_by: user.id,
    })
    .select()
    .single()

  if (insertError) {
    console.error('Lead insert error:', insertError.message)
    return NextResponse.json({ error: insertError.message }, { status: 500 })
  }

  await writeAuditLog(supabase, orgId, user.id, 'create', 'lead', lead.id, { name: lead.business_name })

  return NextResponse.json({ lead }, { status: 201 })
}
