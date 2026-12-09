import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'
import { isAIConfigured, getModel } from '@/lib/ai'

const schema = z.object({
  query: z.string().max(500).optional(),
  sector: z.string().max(100).optional(),
  city: z.string().max(100).default('الإسكندرية'),
})

const RESEARCH_PROMPT = `أنت Lead Research Agent لشركة MAGIXA للبرمجيات في الإسكندرية، مصر.

مهمتك: اقترح قائمة من أنواع الأعمال التجارية المحتملة التي قد تحتاج خدمات برمجية من MAGIXA.

قواعد:
- لا تخترع أرقام هواتف أو بريد إلكتروني أو أسماء مالكين
- confidence_score: مدى احتياج هذا النوع للخدمة (0-100)
- potential_problem: مشكلة حقيقية شائعة في هذا القطاع
- suggested_service: خدمة MAGIXA المناسبة

خدمات MAGIXA: موقع تجاري، تجارة إلكترونية، POS، CRM، ERP، إدارة مخزون، نظام حجوزات، نظام عيادة، LMS، تطبيق مخصص

أعط 6 اقتراحات متنوعة. رد بـ JSON array فقط بدون أي نص آخر.`

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!isAIConfigured()) {
    return NextResponse.json({
      leads: [],
      message: 'لم يتم ضبط مفتاح الذكاء الاصطناعي. أضف GROQ_API_KEY في .env.local',
      configured: false,
    })
  }

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed' }, { status: 422 })

  const { query, sector, city } = parsed.data

  try {
    const { generateText } = await import('ai')
    const model = getModel('structured')

    const userPrompt = `ابحث عن أنواع أعمال تجارية محتملة في ${city}${sector ? ' — قطاع: ' + sector : ''}${query ? ' — ' + query : ''}.

رد بـ JSON array فقط:
[{
  "business_name": "وصف نوع العمل (مثل: محل ملابس نسائية)",
  "business_category": "${sector || 'تجارة'}",
  "location": "${city}",
  "website": null,
  "phone": null,
  "potential_problem": "المشكلة الشائعة في هذا النوع",
  "suggested_service": "خدمة MAGIXA المناسبة",
  "confidence_score": 75,
  "notes": "ملاحظة مختصرة"
}]`

    const result = await generateText({
      model: model!,
      system: RESEARCH_PROMPT,
      prompt: userPrompt,
    })

    const jsonMatch = result.text.match(/\[[\s\S]*\]/)
    if (!jsonMatch) {
      return NextResponse.json({ leads: [], message: 'الوكيل لم يُرجع JSON منظم — حاول مجدداً' })
    }

    const leads = JSON.parse(jsonMatch[0])
    return NextResponse.json({ leads, configured: true })
  } catch (err: unknown) {
    console.error('Lead research error:', err)
    return NextResponse.json({
      leads: [],
      error: 'فشل البحث — ' + (err instanceof Error ? err.message : 'خطأ غير معروف'),
    }, { status: 500 })
  }
}
