import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId } from '@/lib/db'
import { z } from 'zod'
import { isAIConfigured, getModel } from '@/lib/ai'

const schema = z.object({
  business_name: z.string().min(2).max(200),
  business_type: z.string().min(2).max(200),
  problem: z.string().max(500).optional(),
  service: z.string().max(200).optional(),
  tone: z.enum(['friendly', 'professional', 'casual']).default('friendly'),
})

const SYSTEM = `أنت Sales Message Agent لشركة MAGIXA للبرمجيات في الإسكندرية.

مهمتك: كتابة رسالة واتساب طبيعية وشخصية بالعربية المصرية.

قواعد الكتابة:
- الرسالة قصيرة (5-7 أسطر)
- لغة طبيعية وبشرية — مش روبوت
- لا تبالغ في المدح
- لا تبدأ بـ "السيد المحترم" أو "أخي الكريم"
- تعرّف بنفسك بسرعة كـ MAGIXA
- اذكر مشكلة واحدة محددة شائعة في هذا النوع من الأعمال
- اقترح حلاً بشكل طبيعي
- اختم بدعوة للتواصل غير ضاغطة
- لا تضع أي placeholder مثل [اسم] أو {الاسم}
- إيموجي واحد أو اتنين بس`

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // AI usage is limited to authenticated members of a MAGIXA organization.
  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed' }, { status: 422 })

  const { business_name, business_type, problem, service, tone } = parsed.data
  const toneInstructions = {
    friendly: 'ودية وبسيطة، كأنك بتبدأ تعارف محترم.',
    professional: 'مهنية ومباشرة، مع احترام وقت صاحب النشاط.',
    casual: 'خفيفة وطبيعية من غير مبالغة أو ألفة زائدة.',
  }[tone]

  if (!isAIConfigured()) {
    const opening = tone === 'professional'
      ? `أود التواصل معكم بخصوص نشاط ${business_name}.`
      : tone === 'casual'
        ? `كنت حابب أشارككم فكرة ممكن تفيد نشاط ${business_name}.`
        : `حبيت أشارككم فكرة بسيطة ممكن تفيد نشاط ${business_name}.`

    return NextResponse.json({
      message: `السلام عليكم،

أنا من فريق MAGIXA للبرمجيات في الإسكندرية.

${opening}

إدارة أنشطة ${business_type} ممكن يكون فيها تفاصيل كتير، و${problem?.trim() || 'تنظيم الطلبات ومتابعة الشغل اليومي'} أحيانًا بياخد وقت ومجهود.

${service?.trim() ? `ممكن نناقش حل زي ${service.trim()} لو مناسب لاحتياجكم.` : 'بنطور حلول برمجية عملية لتنظيم الشغل حسب احتياج كل نشاط.'}

لو مناسب لحضرتكم، نقدر نتكلم بشكل مختصر ونفهم احتياجكم أكتر. 👋`,
      demo: true,
      configured: false,
      note: 'رسالة توضيحية بديلة — أضف GROQ_API_KEY لتوليد نسخة مخصصة بالنبرة المطلوبة.',
    })
  }

  try {
    const { generateText } = await import('ai')
    const model = getModel('fast')

    const result = await generateText({
      model: model!,
      system: SYSTEM,
      prompt: `اكتب رسالة واتساب لـ:
- اسم العمل: ${business_name}
- نوع العمل: ${business_type}
- النبرة المطلوبة: ${toneInstructions}
${problem ? '- المشكلة المحتملة (تعامل معها كفرضية لا كمعلومة مؤكدة): ' + problem : ''}
${service ? '- الخدمة المقترحة (لا تدّعِ أن العميل طلبها): ' + service : ''}`,
    })

    return NextResponse.json({ message: result.text, configured: true })
  } catch {
    return NextResponse.json({
      error: 'تعذر توليد الرسالة حاليًا. حاول مرة أخرى.',
    }, { status: 500 })
  }
}
