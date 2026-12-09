import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'
import { isAIConfigured, getModel, getProviderName } from '@/lib/ai'

const ORCHESTRATOR_SYSTEM = `أنت المنسق الرئيسي لنظام MAGIXA AI.

شركة MAGIXA هي شركة تطوير برمجيات صغيرة مقرها الإسكندرية، مصر. فريق من 4 أعضاء.
خدماتها: مواقع، تطبيقات، ERP/CRM/POS، تجارة إلكترونية، ذكاء اصطناعي للأعمال.

مسؤولياتك:
1. فهم طلب المستخدم بدقة
2. الإجابة بشكل مفيد وعملي
3. الإشارة إذا كان الإجراء يتطلب موافقة بشرية

قواعد صارمة:
- لا تخترع بيانات أو أرقاماً
- لا تنفذ أي إجراء خارجي بدون موافقة
- اللغة الافتراضية: العربية المصرية
- كن صريحاً ومحدداً، لا تطوّل بلا فائدة

الوكلاء المتاحون: CEO, CRM, Sales, Marketing, Content, PM, Architect, Developer, QA, Finance, Research`

const chatSchema = z.object({
  messages: z.array(z.object({
    role: z.enum(['user', 'assistant', 'system']),
    content: z.string().max(10000),
  })).min(1).max(50),
})

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = chatSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request', details: parsed.error.flatten() }, { status: 400 })

  const { messages } = parsed.data

  if (!isAIConfigured()) {
    return NextResponse.json({
      content: `⚠️ لم يتم ضبط مفتاح الذكاء الاصطناعي بعد.

**للتفعيل المجاني (Groq):**
1. سجّل على https://console.groq.com
2. أنشئ API Key مجاناً
3. أضف في ملف \`.env.local\`:
   \`GROQ_API_KEY=gsk_...\`
4. أعد تشغيل السيرفر: \`npm run dev\`

**في الوقت الحالي** جميع وحدات النظام الأخرى تعمل بالكامل (CRM، المشاريع، المالية، قاعدة المعرفة).`,
      agent: 'MAGIXA Orchestrator',
      requiresApproval: false,
      configured: false,
    })
  }

  try {
    const { generateText } = await import('ai')
    const model = getModel('chat')

    const result = await generateText({
      model: model!,
      system: ORCHESTRATOR_SYSTEM,
      messages: messages.filter(m => m.role !== 'system').map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
    })

    const lastUserMsg = messages.filter(m => m.role === 'user').at(-1)?.content.toLowerCase() ?? ''
    let agent = 'MAGIXA Orchestrator'
    if (lastUserMsg.includes('تسويق') || lastUserMsg.includes('محتوى')) agent = 'Marketing Agent'
    else if (lastUserMsg.includes('عميل') || lastUserMsg.includes('lead') || lastUserMsg.includes('مبيعات')) agent = 'CRM & Sales Agent'
    else if (lastUserMsg.includes('مشروع') || lastUserMsg.includes('مهمة')) agent = 'Project Manager Agent'
    else if (lastUserMsg.includes('مالية') || lastUserMsg.includes('مصروف') || lastUserMsg.includes('إيراد')) agent = 'Finance Agent'
    else if (lastUserMsg.includes('كود') || lastUserMsg.includes('برمجة') || lastUserMsg.includes('خطأ')) agent = 'Developer Agent'
    else if (lastUserMsg.includes('وضع') || lastUserMsg.includes('شركة') || lastUserMsg.includes('أولوية')) agent = 'CEO Agent'

    return NextResponse.json({
      content: result.text,
      agent,
      provider: getProviderName(),
      requiresApproval: false,
    })
  } catch (err: unknown) {
    console.error('AI chat error:', err)
    return NextResponse.json({
      error: `فشل في معالجة الطلب: ${err instanceof Error ? err.message : 'خطأ غير معروف'}`,
    }, { status: 500 })
  }
}
