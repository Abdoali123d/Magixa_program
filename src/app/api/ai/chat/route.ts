import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

const ORCHESTRATOR_SYSTEM_PROMPT = `أنت المنسق الرئيسي لنظام MAGIXA AI.

شركة MAGIXA هي شركة تطوير برمجيات صغيرة مقرها الإسكندرية، مصر. فريق مكون من 4 أعضاء.
خدماتها: تطوير المواقع، التطبيقات، أنظمة ERP/CRM/POS، التجارة الإلكترونية، والحلول المدعومة بالذكاء الاصطناعي.

مسؤولياتك:
1. فهم طلب المستخدم بدقة
2. تحديد الوكيل المتخصص المناسب
3. تقديم إجابة مفيدة وعملية
4. الإشارة إذا كان الإجراء يتطلب موافقة بشرية

قواعد صارمة:
- لا تخترع بيانات أو أرقاماً غير موجودة في قاعدة البيانات
- لا تنفذ أي إجراء خارجي (إرسال رسائل، نشر محتوى) بدون موافقة
- إذا كانت المعلومات غير كافية، اطلب المزيد من المستخدم
- كن واضحاً ومحدداً في إجاباتك
- اللغة الافتراضية: العربية المصرية
- الوكلاء المتاحون: CEO Agent, Business Strategy Agent, Lead Research Agent, CRM Agent, Sales Message Agent, Marketing Agent, Content Agent, LinkedIn Agent, Support Agent, PM Agent, Architect Agent, Developer Agent, QA Agent, Finance Agent, Research Agent`

const chatSchema = z.object({
  messages: z.array(
    z.object({
      role: z.enum(['user', 'assistant', 'system']),
      content: z.string().max(10000),
    })
  ).min(1).max(50),
})

export async function POST(request: Request) {
  // Auth check
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Parse and validate
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = chatSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request', details: parsed.error.flatten() }, { status: 400 })
  }

  const { messages } = parsed.data

  // Check if OpenAI key is configured
  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({
      content: `⚠️ مفتاح OpenAI API غير مُعد بعد.

لتفعيل الوكلاء الذكيين:
1. انسخ ملف \`.env.example\` إلى \`.env.local\`
2. أضف مفتاح \`OPENAI_API_KEY=sk-...\`
3. أعد تشغيل الخادم

في هذه الأثناء، يمكنك:
- استخدام جميع وحدات النظام الأخرى (CRM، المشاريع، المالية)
- إضافة البيانات وإدارة الفريق
- مراجعة لوحة التحكم`,
      agent: 'MAGIXA Orchestrator',
      requiresApproval: false,
    })
  }

  try {
    const { openai } = await import('@ai-sdk/openai')
    const { generateText } = await import('ai')

    const result = await generateText({
      model: openai('gpt-4o-mini'),
      system: ORCHESTRATOR_SYSTEM_PROMPT,
      messages: messages.filter(m => m.role !== 'system'),
    })

    // Determine which agent handled this (simple heuristic)
    const lastUserMsg = messages.filter(m => m.role === 'user').at(-1)?.content.toLowerCase() ?? ''
    let agent = 'MAGIXA Orchestrator'
    if (lastUserMsg.includes('تسويق') || lastUserMsg.includes('محتوى')) agent = 'Marketing Strategy Agent'
    else if (lastUserMsg.includes('عميل') || lastUserMsg.includes('مبيعات')) agent = 'CRM & Sales Agent'
    else if (lastUserMsg.includes('مشروع') || lastUserMsg.includes('مهمة')) agent = 'Project Manager Agent'
    else if (lastUserMsg.includes('مالية') || lastUserMsg.includes('مصروف')) agent = 'Finance Agent'
    else if (lastUserMsg.includes('كود') || lastUserMsg.includes('برمجة')) agent = 'Developer Agent'
    else if (lastUserMsg.includes('وضع') || lastUserMsg.includes('شركة')) agent = 'CEO Agent'

    return NextResponse.json({
      content: result.text,
      agent,
      requiresApproval: false,
    })
  } catch (err: unknown) {
    console.error('AI chat error:', err)
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: `فشل في معالجة الطلب: ${message}` }, { status: 500 })
  }
}
