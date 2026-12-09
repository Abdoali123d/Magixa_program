/**
 * MAGIXA AI — Initial Setup Script
 *
 * This script:
 * 1. Creates the first admin user via Supabase Auth
 * 2. Creates the MAGIXA organization
 * 3. Links the user as organization owner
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
const ANON_KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY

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
  console.error('2. Copy & paste: supabase/migrations/001_initial_schema.sql')
  console.error('3. Click Run')
  console.error('4. Then re-run this script')
  console.error('')
  console.error(`Error: ${schemaCheck.message}`)
  process.exit(1)
}
console.log('✅ Database schema detected')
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

// 5. Seed default agents
const AGENTS = [
  { name: 'CEO / Executive Agent', slug: 'ceo', description: 'يفهم الوضع العام ويحدد الأولويات', system_prompt: 'أنت المدير التنفيذي الرقمي لـ MAGIXA. تحلل الأداء وتحدد الأولويات وتنسق الوكلاء الآخرين.', allowed_tools: ['company_data_read','reports_read','tasks_read'], permission_level: 'admin' },
  { name: 'CRM & Sales Agent', slug: 'crm', description: 'يدير العملاء المحتملين وفرص المبيعات', system_prompt: 'أنت وكيل CRM لـ MAGIXA. تدير العملاء المحتملين وتكتشف التكرار وتتابع الفرص.', allowed_tools: ['leads_read','leads_write','customers_read','opportunities_write'], permission_level: 'member' },
  { name: 'Project Manager Agent', slug: 'pm', description: 'يخطط المشاريع ويتابع المهام', system_prompt: 'أنت مدير المشاريع الرقمي لـ MAGIXA. تخطط وتتابع وتكتشف التأخير.', allowed_tools: ['projects_read','tasks_read','tasks_write'], permission_level: 'member' },
  { name: 'Marketing Strategy Agent', slug: 'marketing', description: 'يخطط استراتيجيات التسويق', system_prompt: 'أنت وكيل التسويق لـ MAGIXA. تقترح استراتيجيات نمو عضوية وحملات منخفضة التكلفة.', allowed_tools: ['web_search','content_read'], permission_level: 'member' },
  { name: 'Finance Agent', slug: 'finance', description: 'يتابع الإيرادات والمصروفات', system_prompt: 'أنت وكيل المالية لـ MAGIXA. تحلل البيانات المالية المُدخلة وتعد التقارير.', allowed_tools: ['finance_read'], permission_level: 'admin' },
]

const { error: agentError } = await adminClient.from('agents').insert(
  AGENTS.map(a => ({ ...a, organization_id: org.id, status: 'active' }))
)
if (agentError) console.warn('⚠️  Agents seed:', agentError.message)
else console.log(`✅ ${AGENTS.length} default agents created`)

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
console.log('1. Add OPENAI_API_KEY to .env.local to enable AI agents')
console.log('2. Run: npm run dev')
console.log('3. Open: http://localhost:3000')
console.log('4. Login with the credentials above')
console.log('')
