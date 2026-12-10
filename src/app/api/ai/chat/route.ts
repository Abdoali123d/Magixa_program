import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId } from '@/lib/db'
import { enforceAIQuota } from '@/lib/ai-rate-limit'
import { isAIConfigured, getModel, getProviderName } from '@/lib/ai'
import { chatRequestSchema } from '@/lib/ai-validation'

const ORCHESTRATOR_SYSTEM = `أنت المنسق الرئيسي لنظام MAGIXA AI.

شركة MAGIXA هي شركة تطوير برمجيات صغيرة مقرها الإسكندرية، مصر. فريق من 4 أعضاء.
خدماتها: مواقع، تطبيقات، ERP/CRM/POS، تجارة إلكترونية، ذكاء اصطناعي للأعمال.

مسؤولياتك:
1. فهم طلب المستخدم بدقة
2. الإجابة بشكل مفيد وعملي
3. الإشارة إذا كان الإجراء يتطلب موافقة بشرية

قواعد صارمة:
- أنت مساعد نصي فقط في هذا المسار، ولا توجد أدوات تنفيذ أو بحث ويب متصلة بك.
- لا تدّعِ أنك استدعيت وكيلاً متخصصاً أو نفذت مهمة أو حفظت بيانات أو أرسلت رسالة.
- لا تخترع بيانات أو أرقاماً أو نتائج بحث.
- لا تنفذ أي إجراء خارجي؛ عند الحاجة اشرح الخطوة التي يجب أن ينفذها المستخدم.
- اللغة الافتراضية: العربية المصرية.
- كن صريحاً ومحدداً، لا تطوّل بلا فائدة.`



export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // AI usage is limited to authenticated members of a MAGIXA organization.
  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Organization membership required' }, { status: 403 })

  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }) }

  const parsed = chatRequestSchema.safeParse(body)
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

**ملاحظة:** هذا المسار يقدّم إجابات نصية فقط. لا ينفّذ عمليات CRM أو المالية أو النشر، ولا يتصل بخدمات خارجية.`,
      agent: 'MAGIXA Orchestrator',
      requiresApproval: false,
      configured: false,
    })
  }

  const quotaResponse = await enforceAIQuota(supabase)
  if (quotaResponse) return quotaResponse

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
    let suggestedSpecialist = 'عام'
    if (lastUserMsg.includes('تسويق') || lastUserMsg.includes('محتوى')) suggestedSpecialist = 'التسويق والمحتوى'
    else if (lastUserMsg.includes('عميل') || lastUserMsg.includes('lead') || lastUserMsg.includes('مبيعات')) suggestedSpecialist = 'المبيعات وCRM'
    else if (lastUserMsg.includes('مشروع') || lastUserMsg.includes('مهمة')) suggestedSpecialist = 'إدارة المشاريع'
    else if (lastUserMsg.includes('مالية') || lastUserMsg.includes('مصروف') || lastUserMsg.includes('إيراد')) suggestedSpecialist = 'المالية'
    else if (lastUserMsg.includes('كود') || lastUserMsg.includes('برمجة') || lastUserMsg.includes('خطأ')) suggestedSpecialist = 'التطوير البرمجي'
    else if (lastUserMsg.includes('وضع') || lastUserMsg.includes('شركة') || lastUserMsg.includes('أولوية')) suggestedSpecialist = 'الإدارة والتخطيط'

    return NextResponse.json({
      content: result.text,
      agent: 'MAGIXA Orchestrator',
      suggestedSpecialist,
      routingMode: 'advisory_only',
      provider: getProviderName(),
      requiresApproval: false,
    })
  } catch (err: unknown) {
    console.error('AI chat error:', err)
    return NextResponse.json({
      error: 'تعذر إكمال الطلب حاليًا. حاول مرة أخرى.',
    }, { status: 500 })
  }
}
