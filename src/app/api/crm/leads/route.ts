import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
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

  // When schema is applied, replace with:
  // const { data, error } = await supabase.from('leads').select('*').order('created_at', { ascending: false })
  // For now return empty until Supabase is configured
  return NextResponse.json({ leads: [] })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = createLeadSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })
  }

  const data = parsed.data

  // Duplicate detection: normalize name + phone + domain
  const normalizedName = data.business_name.toLowerCase().trim()
  const normalizedPhone = data.phone ? normalizePhone(data.phone) : null
  const normalizedDomain = data.website ? normalizeDomain(data.website) : null

  // TODO: when Supabase schema is ready, check for duplicates:
  // const { data: existing } = await supabase
  //   .from('leads')
  //   .select('id, business_name, status')
  //   .or(`business_name.ilike.${normalizedName},phone.eq.${normalizedPhone}`)
  //
  // if (existing?.length) {
  //   return NextResponse.json({ error: 'duplicate', matches: existing }, { status: 409 })
  // }

  // TODO: insert into Supabase when schema is ready
  // const { data: lead, error } = await supabase.from('leads').insert({
  //   ...data,
  //   organization_id: orgId,
  //   status: 'NEW',
  //   is_blocked: false,
  //   created_by: user.id,
  // }).select().single()

  // Placeholder response until DB is ready
  return NextResponse.json({
    lead: {
      id: crypto.randomUUID(),
      ...data,
      status: 'NEW',
      is_blocked: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    message: 'Lead created (Supabase schema not yet applied)',
  }, { status: 201 })
}
