/**
 * MAGIXA AI — Initial Setup Script
 *
 * This script:
 * 1. Creates the first admin user via Supabase Auth
 * 2. Creates the MAGIXA organization
 * 3. Links the user as organization owner
 * 4. Verifies the complete database migration set is already installed
 *
 * Usage:
 *   node scripts/setup.mjs
 *
 * Requires SUPABASE_SERVICE_ROLE_KEY in .env.local
 */

import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { createClient } from '@supabase/supabase-js'
import * as readline from 'readline'

const __dir = dirname(fileURLToPath(import.meta.url))

// ── Load env ──────────────────────────────────────────────────────────────────
function loadEnv() {
  try {
    const envFile = readFileSync(join(__dir, '../.env.local'), 'utf8')
    const env = {}
    for (const line of envFile.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eq = trimmed.indexOf('=')
      if (eq === -1) continue
      const key = trimmed.slice(0, eq).trim()
      const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '')
      env[key] = val
    }
    return env
  } catch { return {} }
}

const env = loadEnv()
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_KEY

// ── Validate ──────────────────────────────────────────────────────────────────
if (!SUPABASE_URL || SUPABASE_URL.includes('your-project')) {
  console.error('❌ NEXT_PUBLIC_SUPABASE_URL not set')
  process.exit(1)
}

if (!SERVICE_ROLE_KEY || SERVICE_ROLE_KEY.includes('your-service-role')) {
  console.error('❌ SUPABASE_SERVICE_ROLE_KEY not set in .env.local')
  console.error('')
  console.error('Get it from:')
  console.error('https://supabase.com/dashboard/project/hvtbzxfwgecjqpsokvwg/settings/api')
  console.error('Section: "Project API keys" → service_role (secret)')
  process.exit(1)
}

// ── Supabase admin client ─────────────────────────────────────────────────────
const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false }
})

// ── Prompt helper ─────────────────────────────────────────────────────────────
function prompt(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  return new Promise(resolve => rl.question(question, ans => { rl.close(); resolve(ans) }))
}

function promptHidden(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  process.stdout.write(question)
  process.stdin.setRawMode(true)
  return new Promise(resolve => {
    let val = ''
    process.stdin.on('data', function handler(ch) {
      ch = ch.toString()
      if (ch === '\n' || ch === '\r' || ch === '\u0004') {
        process.stdin.setRawMode(false)
        process.stdin.removeListener('data', handler)
        rl.close()
        process.stdout.write('\n')
        resolve(val)
      } else if (ch === '\u0003') {
        process.exit()
      } else {
        val += ch
        process.stdout.write('*')
      }
    })
  })
}

// ── Main ──────────────────────────────────────────────────────────────────────
console.log('')
console.log('╔═══════════════════════════════════════╗')
console.log('║     MAGIXA AI — Initial Setup         ║')
console.log('╚═══════════════════════════════════════╝')
console.log('')

// Check if schema is applied
const { error: schemaCheck } = await adminClient.from('organizations').select('id').limit(1)
if (schemaCheck) {
  console.error('❌ Database schema not found!')
  console.error('')
  console.error('Please apply the migration first:')
  console.error('1. Go to: https://supabase.com/dashboard/project/hvtbzxfwgecjqpsokvwg/sql/new')
  console.error('2. Copy & paste: supabase/migrations/20261208215956_initial_schema.sql')
  console.error('3. Click Run')
  console.error('4. Then re-run this script')
  console.error('')
  console.error(`Error: ${schemaCheck.message}`)
  process.exit(1)
}
console.log('✅ Database baseline detected')
console.log('')

// Refuse to create an account or organization against a partially migrated database.
const REQUIRED_TABLES = [
  'marketing_campaigns',
  'ai_usage_limits',
  'automation_runs',
  'automation_events',
  'approval_action_executions',
  'automation_task_effects',
  'contacts',
  'sales_opportunities',
  'communication_records',
  'system_settings',
  'agent_messages',
  'agent_executions',
  'approval_decisions',
  'integrations',
  'invitations',
  'profiles',
  'organization_members',
  'knowledge_documents',
]

const migrationChecks = await Promise.all(
  REQUIRED_TABLES.map(async table => {
    const { error } = await adminClient.from(table).select('*', { head: true, count: 'exact' }).limit(1)
    return { table, error }
  })
)
const missingMigrations = migrationChecks
  .filter(check => check.error)
  .map(check => check.table)

if (missingMigrations.length > 0) {
  console.error('❌ Database migrations are incomplete.')
  console.error('Missing or inaccessible tables:', missingMigrations.join(', '))
  console.error('Complete migrations 001–016 before creating the first user or organization.')
  console.error('For an existing project with an empty migration history, follow docs/EXISTING_SUPABASE_ADOPTION.md.')
  process.exit(1)
}

const { data: schemaVersion, error: schemaVersionError } = await adminClient
  .from('magixa_schema_version')
  .select('version')
  .eq('version', '20261211000016')
  .maybeSingle()

if (schemaVersionError || !schemaVersion) {
  console.error('❌ Database hardening migrations 001–016 are not fully installed.')
  console.error('The private schema readiness marker from migration 016 is missing.')
  console.error('Do not create users or organizations in a partially migrated database.')
  console.error('For an existing project, follow docs/EXISTING_SUPABASE_ADOPTION.md.')
  process.exit(1)
}

const { error: invitationRpcError } = await adminClient.rpc('accept_organization_invitation', { p_token: 'migration-readiness-probe' })
if (!invitationRpcError || !invitationRpcError.message.includes('unauthorized')) {
  console.error('❌ Invitation acceptance migration 012 is missing or not callable as expected.')
  console.error('Follow docs/EXISTING_SUPABASE_ADOPTION.md and complete the reviewed migration sequence.')
  process.exit(1)
}

console.log('✅ Database migrations 001–016 detected; private readiness marker verified')
console.log('')

// Check if org already exists
const { data: existingOrgs } = await adminClient.from('organizations').select('id, name').limit(1)
if (existingOrgs && existingOrgs.length > 0) {
  console.log(`⚠️  Organization already exists: "${existingOrgs[0].name}"`)
  const cont = await prompt('Continue and create another admin user? (y/N): ')
  if (cont.toLowerCase() !== 'y') process.exit(0)
}

// Collect user info
console.log('── Create First Admin User ──────────────')
const fullName = await prompt('Full name: ')
const email = await prompt('Email address: ')
let password
try {
  password = await promptHidden('Password (min 8 chars): ')
} catch {
  // fallback if raw mode not available (e.g. piped input)
  password = await prompt('Password (min 8 chars): ')
}

if (password.length < 8) {
  console.error('❌ Password must be at least 8 characters')
  process.exit(1)
}

console.log('')
console.log('── Create Organization ───────────────────')
const orgName = await prompt('Organization name (default: MAGIXA): ') || 'MAGIXA'

console.log('')
console.log('Creating user and organization...')

// 1. Create auth user
const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: { full_name: fullName }
})

if (authError) {
  console.error('❌ Failed to create user:', authError.message)
  process.exit(1)
}
const userId = authData.user.id
console.log(`✅ User created: ${email} (${userId})`)

// 2. Create profile
const { error: profileError } = await adminClient.from('profiles').upsert({
  id: userId,
  full_name: fullName,
})
if (profileError) console.warn('⚠️  Profile upsert:', profileError.message)
else console.log('✅ Profile created')

// 3. Create organization
const slug = orgName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
const { data: org, error: orgError } = await adminClient.from('organizations').insert({
  name: orgName,
  slug: slug + '-' + Date.now().toString(36),
  website: 'https://magixa.tech',
  industry: 'Software Development',
  timezone: 'Africa/Cairo',
  default_lang: 'ar',
}).select().single()

if (orgError) {
  console.error('❌ Failed to create organization:', orgError.message)
  process.exit(1)
}
console.log(`✅ Organization created: "${org.name}" (${org.id})`)

// 4. Add user as owner
const { error: memberError } = await adminClient.from('organization_members').insert({
  organization_id: org.id,
  user_id: userId,
  role: 'owner',
})
if (memberError) {
  console.error('❌ Failed to add member:', memberError.message)
  process.exit(1)
}
console.log('✅ User added as organization owner')

// 5. Seed default agents. Migration 009 also provisions these for existing organizations.
const AGENTS = [
  { name: 'CEO / Executive Agent', slug: 'ceo', description: 'يراجع مؤشرات الشركة ويحدد الأولويات بناءً على السجلات الفعلية', system_prompt: 'أنت الوكيل التنفيذي لـ MAGIXA. حلل البيانات المؤسسية المتاحة، وافصل بوضوح بين الحقائق المسجلة والتقديرات والتوصيات والبيانات الناقصة. لا تخترع أرقامًا ولا تدّعِ تنفيذ إجراءات.', allowed_tools: ['company_data_read','reports_read','tasks_read'], permission_level: 'admin' },
  { name: 'Business Strategy Agent', slug: 'strategy', description: 'يحلل فرص النمو والقطاعات وخيارات الشركة', system_prompt: 'أنت وكيل استراتيجية الأعمال في MAGIXA. قدم توصيات واقعية تناسب فريقًا صغيرًا وميزانية محدودة، وحدد الافتراضات والمخاطر وما يحتاج تحققًا خارجيًا.', allowed_tools: ['company_data_read','reports_read'], permission_level: 'member' },
  { name: 'Lead Research Agent', slug: 'lead-research', description: 'يحلل سجل العملاء الحالي ويقترح فرصًا تحتاج تحققًا', system_prompt: 'أنت وكيل بحث العملاء. راجع سجلات العملاء المحتملين الحالية واكتشف الفرص والفجوات والتكرار. لا تدّعِ إجراء بحث ويب أو العثور على منشآت جديدة؛ لا يوجد مصدر بحث خارجي متصل في هذا المسار.', allowed_tools: ['leads_read','opportunities_read'], permission_level: 'member' },
  { name: 'CRM & Sales Agent', slug: 'crm', description: 'يحلل العملاء المحتملين وفرص البيع وسجل التواصل', system_prompt: 'أنت وكيل CRM والمبيعات. اعتمد على السجلات المتاحة فقط، ولفت الانتباه إلى العملاء المحظورين أو غير المهتمين أو الذين سبق التواصل معهم. لا تنشئ أو تعدل سجلات.', allowed_tools: ['leads_read','customers_read','opportunities_read','communications_read'], permission_level: 'member' },
  { name: 'Sales Message Agent', slug: 'sales-msg', description: 'يجهز مسودات رسائل بيع شخصية دون إرسالها', system_prompt: 'أنت وكيل صياغة رسائل المبيعات لـ MAGIXA. اكتب رسائل مصرية قصيرة وطبيعية، ولا تدّعِ علاقة سابقة أو بحثًا لم يحدث. المسودات فقط؛ لا ترسل رسائل.', allowed_tools: ['leads_read','communications_read','messages_draft'], permission_level: 'member' },
  { name: 'Marketing Strategy Agent', slug: 'marketing', description: 'يراجع المحتوى الحالي ويقترح تسويقًا عضويًا عمليًا', system_prompt: 'أنت وكيل التسويق لـ MAGIXA. أعط أفكارًا عضوية قليلة التكلفة، واستند إلى المحتوى المسجل عند توفره. لا تدّعِ الاطلاع على تحليلات منصات خارجية أو تشغيل حملات.', allowed_tools: ['content_read','company_data_read'], permission_level: 'member' },
  { name: 'Content Creation Agent', slug: 'content', description: 'ينشئ مسودات محتوى مخصصة للمنصات المختلفة', system_prompt: 'أنت وكيل إنشاء المحتوى. اكتب مسودات خاصة بكل منصة، ولا تخترع نتائج أو عملاء أو مشاريع. النشر والجدولة غير متاحين من هذا المسار.', allowed_tools: ['content_read','brand_guidelines_read'], permission_level: 'member' },
  { name: 'LinkedIn Agent', slug: 'linkedin', description: 'يحلل مسودات لينكدإن ويجهز محتوى ومقترحات', system_prompt: 'أنت وكيل LinkedIn. جهز أفكارًا ومسودات فقط اعتمادًا على البيانات الداخلية المتاحة. لا تكشط LinkedIn ولا ترسل دعوات أو رسائل ولا تعدل الصفحة.', allowed_tools: ['content_read'], permission_level: 'admin' },
  { name: 'Customer Support Agent', slug: 'support', description: 'يراجع العملاء وسجل التواصل ويقترح ردود الدعم', system_prompt: 'أنت وكيل دعم العملاء. راعِ خصوصية كل عميل ولا تعد بحل أو موعد غير موثق. جهز ردودًا مقترحة فقط ولا تتواصل خارجيًا.', allowed_tools: ['customers_read','communications_read'], permission_level: 'member' },
  { name: 'Project Manager Agent', slug: 'pm', description: 'يراجع المشروعات والمهام والمواعيد المسجلة', system_prompt: 'أنت مدير المشاريع الرقمي. حلل حالات المشروعات والمهام والمواعيد المسجلة، وحدد العوائق والمخاطر. اقترح المهام ولا تنشئها أو تعدلها.', allowed_tools: ['projects_read','tasks_read'], permission_level: 'member' },
  { name: 'Software Architect Agent', slug: 'architect', description: 'يراجع وثائق الشركة والمشروعات ويقترح تصميمًا تقنيًا', system_prompt: 'أنت مهندس معماري برمجي. اشرح المفاضلات واختر أبسط حل قابل للصيانة، ولا تدّعِ فحص مستودع أو نظام لم يتم تزويدك به.', allowed_tools: ['knowledge_read','projects_read'], permission_level: 'admin' },
  { name: 'Developer Agent', slug: 'developer', description: 'يحلل المتطلبات والوثائق ويقترح تغييرات برمجية', system_prompt: 'أنت وكيل التطوير. يمكنك تحليل النصوص والوثائق المرفقة في سياق المؤسسة فقط. لا يوجد وصول GitHub أو Shell أو تعديل ملفات أو قواعد إنتاج في هذا المسار.', allowed_tools: ['knowledge_read','projects_read'], permission_level: 'admin' },
  { name: 'QA & Security Agent', slug: 'qa', description: 'يراجع معلومات المشروعات ووثائق الجودة والأمان', system_prompt: 'أنت وكيل QA والأمان. حدد المخاطر والاختبارات المطلوبة، ولا تدّعِ تشغيل فحوصات أو اكتشاف ثغرات عبر مسح لم يحدث.', allowed_tools: ['knowledge_read','projects_read','tasks_read'], permission_level: 'admin' },
  { name: 'Finance Agent', slug: 'finance', description: 'يحلل المعاملات المالية المسجلة للمالك والمدير فقط', system_prompt: 'أنت وكيل المالية. استخدم المعاملات المسجلة فقط، وميّز الإيراد المحصل عن الفرص والتوقعات، ولا تخترع أي معاملة أو ربح.', allowed_tools: ['finance_read'], permission_level: 'admin' },
  { name: 'Research Agent', slug: 'research', description: 'يلخص قاعدة المعرفة الداخلية ويفصل المعلومات الناقصة', system_prompt: 'أنت وكيل البحث. لخص مستندات قاعدة المعرفة المتاحة، واذكر المصدر الداخلي عند الإمكان. لا تدّعِ البحث على الويب أو التحقق من مصادر خارجية.', allowed_tools: ['knowledge_read'], permission_level: 'member' },
]

const { error: agentError } = await adminClient.from('agents').upsert(
  AGENTS.map(a => ({ ...a, organization_id: org.id, status: 'active' })),
  { onConflict: 'organization_id,slug', ignoreDuplicates: true }
)
if (agentError) console.warn('⚠️  Agents seed:', agentError.message)
else console.log('✅ ' + AGENTS.length + ' default agents ensured')

// 6. Seed knowledge base with MAGIXA company info
const { error: kbError } = await adminClient.from('knowledge_documents').insert([
  {
    organization_id: org.id,
    title: 'ملف شركة MAGIXA',
    content: `شركة MAGIXA للبرمجيات — ملف الشركة

الاسم: MAGIXA
الموقع الإلكتروني: https://magixa.tech
الموقع الجغرافي: الإسكندرية، مصر
حجم الفريق: 4 أعضاء
مرحلة الشركة: فريق برمجيات صغير ومتنامٍ

الوصف:
تطور MAGIXA حلول برمجية عملية تساعد الشركات على إدارة عملياتها وتحسين سير العمل وحل المشكلات التجارية الحقيقية.

الخدمات:
- مواقع تجارية
- منصات تجارة إلكترونية
- تطبيقات ويب مخصصة
- أنظمة POS ونقاط البيع
- أنظمة ERP
- أنظمة CRM
- إدارة المخزون
- إدارة المبيعات والطلبات
- إدارة المواعيد
- لوحات معلومات وتقارير
- تكامل APIs
- حلول قواعد البيانات
- أنظمة إدارة التعلم (LMS)
- برامج إدارة العيادات
- حلول الأتمتة
- ميزات الذكاء الاصطناعي للأعمال
- تطوير برمجيات مخصص

العملاء المستهدفون:
- الشركات الصغيرة والمتوسطة
- محلات الملابس
- أعمال التجارة الإلكترونية
- محلات التجزئة
- أعمال الإلكترونيات
- الموزعون
- السوبرماركت
- العيادات
- المؤسسات التعليمية
- الصالات الرياضية
- الشركات النامية

السوق الأساسي: الإسكندرية والسوق المصري
الأسواق المستقبلية المحتملة: مدن مصرية أخرى ومنطقة الخليج`,
    category: 'ملف الشركة',
    tags: ['magixa', 'الشركة', 'الخدمات'],
    is_confidential: false,
    created_by: userId,
  }
])
if (kbError) console.warn('⚠️  Knowledge base seed:', kbError.message)
else console.log('✅ Company profile added to knowledge base')

// Done
console.log('')
console.log('╔═══════════════════════════════════════╗')
console.log('║         Setup Complete! 🎉            ║')
console.log('╚═══════════════════════════════════════╝')
console.log('')
console.log(`Email:    ${email}`)
console.log(`Org:      ${org.name}`)
console.log(`Org ID:   ${org.id}`)
console.log('')
console.log('Next steps:')
console.log('1. Add GROQ_API_KEY or OPENAI_API_KEY to .env.local to enable AI agents')
console.log('2. Run: npm run dev')
console.log('3. Open: http://localhost:3000')
console.log('4. Login with the credentials above')
console.log('')
