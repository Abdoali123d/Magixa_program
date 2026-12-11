import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

const schema = z.object({
  token: z.string().min(32).max(128),
})

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'سجّل الدخول بنفس البريد الإلكتروني المدعو أولًا.' }, { status: 401 })
  }

  let body: unknown
  try { body = await request.json() } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'رابط الدعوة غير صالح أو منتهي.' }, { status: 422 })
  }

  const { data, error } = await supabase.rpc('accept_organization_invitation', {
    p_token: parsed.data.token,
  })

  if (error) {
    const message = error.message ?? ''
    if (message.includes('invitation_invalid_or_expired')) {
      return NextResponse.json({ error: 'رابط الدعوة غير صالح أو منتهي أو لا يطابق بريد حسابك.' }, { status: 410 })
    }
    if (error.code === '28000') {
      return NextResponse.json({ error: 'سجّل الدخول أولًا.' }, { status: 401 })
    }
    if (error.code === '42501') {
      return NextResponse.json({ error: 'لا يمكن قبول الدعوة بهذا الحساب.' }, { status: 403 })
    }
    console.error('Invitation acceptance failed:', error.code)
    return NextResponse.json({ error: 'تعذر قبول الدعوة حاليًا.' }, { status: 500 })
  }

  const result = Array.isArray(data) ? data[0] : data
  if (!result?.organization_id || !result?.role) {
    return NextResponse.json({ error: 'تعذر تأكيد عضوية الدعوة.' }, { status: 500 })
  }

  return NextResponse.json({
    accepted: true,
    organizationId: result.organization_id,
    role: result.role,
  })
}
