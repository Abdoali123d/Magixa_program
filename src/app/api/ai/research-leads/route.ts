import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

const schema = z.object({
  query: z.string().max(500).optional(),
  sector: z.string().max(100).optional(),
  city: z.string().max(100).default('الإسكندرية'),
})

const RESEARCH_PROMPT = `أنت Lead Research Agent لشركة MAGIXA للبرمجيات في الإسكندرية، مصر.

مهمتك: اقترح قائمة من الأعمال التجارية المحتملة التي قد تحتاج خدمات برمجية من MAGIXA.

قواعد مهمة:
- لا تخترع أرقام هواتف أو بريد إلكتروني أو مواقع لا تعرفها
- confidence_score: مدى ثقتك في أن هذا العمل يحتاج الخدمة (0-100)
- potential_problem: مشكلة حقيقية قد يعاني منها هذا النوع من الأعمال
- suggested_service: خدمة MAGIXA المناسبة

خدمات MAGIXA: موقع تجاري، تجارة إلكترونية، POS، CRM، ERP، إدارة مخزون، نظام حجوزات، نظام عيادة، LMS، تطبيق مخصص

أعط 5-8 اقتراحات متنوعة. رد بـ JSON فقط:`

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({
      leads: [],
      message: 'OPENAI_API_KEY غير مُعد. أضفه في .env.local لتفعيل البحث الذكي.',
      demo: true,
    })
  }

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed' }, { status: 422 })

  const { query, sector, city } = parsed.data

  try {
    const { openai } = await import('@ai-sdk/openai')
    const { generateText } = await import('ai')

    const userPrompt = `ابحث عن أعمال تجارية محتملة في ${city}${sector ? ' — قطاع: ' + sector : ''}${query ? ' — ' + query : ''}.

رد بـ JSON array بهذا الشكل فقط:
[{
  "business_name": "اسم نوع العمل",
  "business_category": "الفئة",
  "location": "${city}",
  "website": null,
  "phone": null,
  "potential_problem": "المشكلة التي يعاني منها",
  "suggested_service": "خدمة MAGIXA المناسبة",
  "confidence_score": 70,
  "notes": "ملاحظة اختيارية"
}]`

    const result = await generateText({
      model: openai('gpt-4o-mini'),
      system: RESEARCH_PROMPT,
      prompt: userPrompt,
    })

    // Extract JSON from response
    const jsonMatch = result.text.match(/\[[\s\S]*\]/)
    if (!jsonMatch) return NextResponse.json({ leads: [], message: 'لم يتمكن الوكيل من إرجاع نتائج منظمة' })

    const leads = JSON.parse(jsonMatch[0])
    return NextResponse.json({ leads })
  } catch (err: unknown) {
    console.error('Lead research error:', err)
    return NextResponse.json({ leads: [], error: 'فشل البحث — ' + (err instanceof Error ? err.message : 'خطأ غير معروف') }, { status: 500 })
  }
}
