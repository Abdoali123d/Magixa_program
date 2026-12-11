const ROUTES: Array<{ slug: string; phrases: string[] }> = [
  { slug: 'lead-research', phrases: ['ابحث عن عميل', 'دور على عميل', 'عميل محتمل', 'عملاء محتملين', 'ابحث عن شركات', 'lead research', 'find leads', 'prospect'] },
  { slug: 'sales-msg', phrases: ['رسالة واتساب', 'اكتب رسالة', 'جهز رسالة', 'مسودة رسالة', 'sales message', 'whatsapp draft'] },
  { slug: 'finance', phrases: ['مالية', 'مصروف', 'إيراد', 'ايراد', 'أرباح', 'ارباح', 'تكلفة', 'cash flow', 'finance'] },
  { slug: 'qa', phrases: ['اختبار', 'جودة', 'أمان', 'امان', 'ثغرة', 'security', 'qa', 'test cases'] },
  { slug: 'developer', phrases: ['كود', 'برمجة', 'bug', 'debug', 'github', 'repository', 'مطور'] },
  { slug: 'architect', phrases: ['معمارية', 'معمار', 'تصميم النظام', 'database schema', 'architecture', 'system design'] },
  { slug: 'pm', phrases: ['مشروع', 'مشروعات', 'مهام', 'مهمة', 'تسليم', 'deadline', 'project manager'] },
  { slug: 'support', phrases: ['دعم فني', 'شكوى عميل', 'مشكلة عميل', 'support ticket', 'customer support'] },
  { slug: 'linkedin', phrases: ['لينكدإن', 'لينكدان', 'linkedin'] },
  { slug: 'content', phrases: ['بوست', 'منشور', 'كابشن', 'ريلز', 'محتوى', 'caption', 'content calendar'] },
  { slug: 'marketing', phrases: ['تسويق', 'حملة', 'جمهور', 'نمو عضوي', 'marketing', 'campaign'] },
  { slug: 'crm', phrases: ['crm', 'متابعة عميل', 'سجل العميل', 'فرص البيع', 'مبيعات', 'pipeline', 'تاريخ التواصل'] },
  { slug: 'research', phrases: ['ابحث عن توثيق', 'مصادر تقنية', 'قارن الأدوات', 'documentation', 'technical research'] },
  { slug: 'ceo', phrases: ['أولويات الشركة', 'وضع الشركة', 'تقرير تنفيذي', 'الإدارة العليا', 'ceo', 'executive summary'] },
]

function normalize(value: string): string {
  return value
    .toLocaleLowerCase('ar')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[\u0640]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function selectAgentSlug(message: string): string {
  const normalized = normalize(message)
  for (const route of ROUTES) {
    if (route.phrases.some(phrase => normalized.includes(normalize(phrase)))) return route.slug
  }
  return 'strategy'
}

export function requestsTaskCreation(message: string): boolean {
  const value = normalize(message)
  const arabicAction = /(?:انشئ|أنشئ|إنشاء|انشاء|اضف|أضف|اضيف|أضيف|إضافة|اضافة|اعمل|أعمل|اعملي|ضيف|سجل|سجّل|تعمل|تضيف)/
  const arabicTask = /(?:مهمة|مهمه)/
  const englishCreate = /\b(?:create|add|make)\b.{0,40}\btask\b|\btask\b.{0,40}\b(?:create|add)\b/i

  return (
    (arabicAction.test(value) && arabicTask.test(value)) ||
    englishCreate.test(value)
  )
}

export function canRunAgent(userRole: string, requiredRole: string): boolean {
  const ranks: Record<string, number> = { member: 1, admin: 2, owner: 3 }
  const actual = ranks[userRole] ?? 0
  const required = ranks[requiredRole] ?? 99
  return actual >= required
}
