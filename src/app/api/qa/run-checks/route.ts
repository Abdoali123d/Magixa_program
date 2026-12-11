import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId } from '@/lib/db'
import { isAIConfigured, getProviderName } from '@/lib/ai'

type CheckStatus = 'pass' | 'fail' | 'warn'
type Check = { name: string; status: CheckStatus; detail: string }
type SecurityHealthRow = {
  table_name: string
  rls_enabled: boolean
  policy_count: number
}

const EXPECTED_TABLES = [
  'organizations', 'profiles', 'organization_members', 'invitations',
  'agents', 'agent_executions', 'agent_messages', 'approval_requests',
  'approval_decisions', 'audit_logs', 'leads', 'customers', 'contacts',
  'sales_opportunities', 'communication_records', 'projects', 'tasks',
  'content_items', 'financial_transactions', 'knowledge_documents',
  'integrations', 'notifications', 'system_settings', 'marketing_campaigns',
  'ai_usage_limits', 'automation_runs', 'automation_events',
  'approval_action_executions', 'automation_task_effects',
]

export async function POST() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'No organization' }, { status: 403 })

  const { data: membership, error: membershipError } = await supabase
    .from('organization_members')
    .select('role')
    .eq('organization_id', orgId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (membershipError || !membership?.role) {
    return NextResponse.json({ error: 'Unable to verify organization role' }, { status: 503 })
  }

  const isAdmin = membership.role === 'owner' || membership.role === 'admin'
  const adminOnlyTables = new Set([
    'invitations',
    'agents',
    'financial_transactions',
    'integrations',
    'system_settings',
    'automation_runs', 'automation_events',
    'approval_action_executions', 'automation_task_effects',
  ])

  const checks: Record<'auth' | 'db' | 'ai' | 'code' | 'config', Check[]> = {
    auth: [], db: [], ai: [], code: [], config: [],
  }

  checks.auth.push({
    name: 'جلسة المستخدم',
    status: 'pass',
    detail: `تم التحقق من المستخدم الحالي: ${user.email ?? user.id}`,
  })
  checks.auth.push({
    name: 'حماية كل الصفحات وواجهات API',
    status: 'warn',
    detail: 'هذا الفحص لا ينفذ اختبارات HTTP لكل المسارات ولكل الأدوار. يلزم اختبار owner وadmin وmember بحسابات منفصلة.',
  })

  const tablesToProbe = [
    'organizations', 'organization_members', 'profiles', 'leads', 'customers',
    'projects', 'tasks', 'financial_transactions', 'approval_requests',
    'approval_decisions', 'agents', 'agent_executions', 'agent_messages',
    'knowledge_documents', 'integrations', 'system_settings', 'marketing_campaigns',
    'automation_runs', 'automation_events', 'approval_action_executions', 'automation_task_effects',
  ]

  for (const table of tablesToProbe) {
    // These tables are intentionally unavailable to ordinary members.
    // Do not report correct RLS denials as application failures or probe
    // sensitive rows from a role that is not supposed to read them.
    if (!isAdmin && adminOnlyTables.has(table)) {
      checks.db.push({
        name: `جدول ${table}`,
        status: 'warn',
        detail: 'لم يتم اختباره من حساب عضو عادي؛ الوصول المباشر لهذا الجدول مخصص للمالك والمدير.',
      })
      continue
    }

    try {
      const { error } = await supabase.from(table).select('*', { head: true, count: 'exact' }).limit(1)
      checks.db.push({
        name: `جدول ${table}`,
        status: error ? 'fail' : 'pass',
        detail: error ? `تعذر الوصول: ${error.message}` : 'الجدول متاح وفق سياسات المستخدم الحالي.',
      })
    } catch {
      checks.db.push({ name: `جدول ${table}`, status: 'fail', detail: 'فشل الاتصال بالجدول.' })
    }
  }

  const { data: securityData, error: securityError } = await supabase.rpc('get_security_health')
  if (securityError) {
    checks.db.push({
      name: 'تدقيق RLS وسياسات الجداول',
      status: 'warn',
      detail: 'تعذر قراءة فحص الحماية. تحقق من تطبيق migration 002_security_hardening.sql على قاعدة الاختبار.',
    })
  } else {
    const rows = (securityData ?? []) as SecurityHealthRow[]
    const byName = new Map(rows.map((row) => [row.table_name, row]))
    const missing = EXPECTED_TABLES.filter((name) => {
      const row = byName.get(name)
      return !row || !row.rls_enabled || Number(row.policy_count) < 1
    })
    checks.db.push({
      name: 'تفعيل RLS ووجود سياسات على كل الجداول',
      status: missing.length === 0 ? 'pass' : 'fail',
      detail: missing.length === 0
        ? `تم العثور على RLS وسياسة واحدة على الأقل في ${EXPECTED_TABLES.length} جدولًا. وجود السياسات لا يثبت صحة منطقها أو عزل المؤسسات.`
        : `تحتاج مراجعة: ${missing.join(', ')}`,
    })
  }

  const { data: ownOrg, error: ownOrgError } = await supabase
    .from('organizations')
    .select('id')
    .eq('id', orgId)
    .maybeSingle()
  checks.db.push({
    name: 'الوصول إلى المؤسسة الحالية',
    status: ownOrgError || !ownOrg ? 'fail' : 'pass',
    detail: ownOrgError || !ownOrg ? 'تعذر قراءة سجل المؤسسة الحالية.' : 'تمكن المستخدم من قراءة المؤسسة المحددة له.',
  })

  checks.ai.push({
    name: 'مزود الذكاء الاصطناعي',
    status: isAIConfigured() ? 'pass' : 'warn',
    detail: isAIConfigured()
      ? `مُعد: ${getProviderName()}`
      : 'غير مُعد؛ أضف GROQ_API_KEY أو OPENAI_API_KEY إلى بيئة الخادم.',
  })

  checks.code.push({
    name: 'TypeScript وESLint والاختبارات والبناء',
    status: 'warn',
    detail: 'هذه الشاشة لا تشغل أدوات البناء. تحقق من آخر نتيجة GitHub Actions قبل الدمج.',
  })
  checks.code.push({
    name: 'اختبار عزل المؤسسات والصلاحيات',
    status: 'warn',
    detail: 'لا يمكن إثبات العزل من جلسة واحدة؛ اختبر مستخدمين من مؤسستين وأدوارًا مختلفة قبل الإنتاج.',
  })

  checks.config.push({
    name: 'Supabase URL',
    status: process.env.NEXT_PUBLIC_SUPABASE_URL?.startsWith('https://') ? 'pass' : 'fail',
    detail: process.env.NEXT_PUBLIC_SUPABASE_URL?.startsWith('https://')
      ? 'عنوان Supabase مضبوط بصيغة HTTPS.'
      : 'NEXT_PUBLIC_SUPABASE_URL غير مضبوط أو غير آمن.',
  })

  checks.config.push({
    name: 'Supabase publishable / anon key',
    status: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? 'pass' : 'fail',
    detail: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ? 'مفتاح العميل موجود؛ لا يتم عرض قيمته في تقرير الفحص.'
      : 'NEXT_PUBLIC_SUPABASE_ANON_KEY غير مضبوط في بيئة النشر.',
  })

  checks.config.push({
    name: 'Supabase server-side execution key',
    status: process.env.SUPABASE_SERVICE_ROLE_KEY ? 'pass' : 'warn',
    detail: process.env.SUPABASE_SERVICE_ROLE_KEY
      ? 'مفتاح الخادم موجود؛ يجب أن يبقى في بيئة الخادم فقط.'
      : 'SUPABASE_SERVICE_ROLE_KEY غير مضبوط؛ ميزات سجل الوكلاء وتنفيذ الإجراءات المميزة ستعيد 503.',
  })

  const categories = [
    { title: 'المصادقة والجلسات', iconName: 'lock', color: 'text-cyan-400', checks: checks.auth },
    { title: 'قاعدة البيانات والحماية', iconName: 'database', color: 'text-violet-400', checks: checks.db },
    { title: 'الذكاء الاصطناعي', iconName: 'zap', color: 'text-orange-400', checks: checks.ai },
    { title: 'جودة الكود والاختبارات', iconName: 'code', color: 'text-green-400', checks: checks.code },
    { title: 'الإعدادات', iconName: 'settings', color: 'text-blue-400', checks: checks.config },
  ]

  return NextResponse.json({ categories, generated_at: new Date().toISOString() })
}
