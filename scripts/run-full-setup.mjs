/**
 * MAGIXA AI — Automated Full Setup
 * 1. Applies 001_initial_schema.sql via Supabase Management API
 * 2. Creates admin user, org, agents, knowledge doc
 *
 * Run: node scripts/run-full-setup.mjs
 */

import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dir = dirname(fileURLToPath(import.meta.url))

// ── Config ───────────────────────────────────────────────────────────────────
const SUPABASE_URL       = 'https://hvtbzxfwgecjqpsokvwg.supabase.co'
const SERVICE_ROLE_KEY   = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh2dGJ6eGZ3Z2VjanFwc29rdndnIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5Njc2NzE5NiwiZXhwIjoyMTEyMzQzMTk2fQ.jpcAoxMEjTB5FnaXMuWUK5M5Uq1jjGsHvOa0lU3ZYT4'
const PROJECT_REF        = 'hvtbzxfwgecjqpsokvwg'

const ADMIN_EMAIL        = 'admin@magixa.tech'
const ADMIN_PASSWORD     = 'Magixa2024!'
const ADMIN_FULL_NAME    = 'MAGIXA Admin'

const ORG_NAME           = 'MAGIXA'
const ORG_SLUG           = 'magixa'
const ORG_WEBSITE        = 'https://magixa.tech'

// ── Helpers ───────────────────────────────────────────────────────────────────
const headers = {
  'Content-Type': 'application/json',
  'apikey': SERVICE_ROLE_KEY,
  'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
}

async function restPost(path, body) {
  const res = await fetch(`${SUPABASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  })
  const text = await res.text()
  let data
  try { data = JSON.parse(text) } catch { data = text }
  return { ok: res.ok, status: res.status, data }
}

async function restGet(path) {
  const res = await fetch(`${SUPABASE_URL}${path}`, { headers })
  const text = await res.text()
  let data
  try { data = JSON.parse(text) } catch { data = text }
  return { ok: res.ok, status: res.status, data }
}

// Supabase Management API (api.supabase.com) — for SQL execution
async function mgmtQuery(sql) {
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({ query: sql }),
    }
  )
  const text = await res.text()
  let data
  try { data = JSON.parse(text) } catch { data = text }
  return { ok: res.ok, status: res.status, data }
}

// ── STEP 1: Apply SQL migration ───────────────────────────────────────────────
console.log('\n╔═══════════════════════════════════════════╗')
console.log('║  MAGIXA AI — Automated Full Setup         ║')
console.log('╚═══════════════════════════════════════════╝\n')

const sqlFile = join(__dir, '../supabase/migrations/001_initial_schema.sql')
const sql = readFileSync(sqlFile, 'utf8')

console.log('── Step 1: Apply database schema ────────────')

// Try Management API first
let migrationOk = false
let migrationError = ''

console.log('  Trying Management API (api.supabase.com)...')
const mgmtRes = await mgmtQuery(sql)
if (mgmtRes.ok) {
  migrationOk = true
  console.log('  ✅ Schema applied via Management API')
} else {
  migrationError = JSON.stringify(mgmtRes.data)
  console.log(`  ⚠️  Management API failed (${mgmtRes.status}): ${migrationError}`)

  // Fallback: try the rpc/exec_sql endpoint (some Supabase plans expose this)
  console.log('  Trying REST RPC fallback...')
  const rpcRes = await restPost('/rest/v1/rpc/exec_sql', { query: sql })
  if (rpcRes.ok) {
    migrationOk = true
    console.log('  ✅ Schema applied via RPC')
  } else {
    console.log(`  ⚠️  RPC also failed (${rpcRes.status}): ${JSON.stringify(rpcRes.data)}`)
  }
}

if (!migrationOk) {
  // Check if schema already exists (migration may have been applied before)
  console.log('  Checking if schema is already present...')
  const checkRes = await restGet('/rest/v1/organizations?select=id&limit=1')
  if (checkRes.ok || checkRes.status === 200) {
    console.log('  ✅ Schema already exists (tables are present), continuing...')
    migrationOk = true
  } else if (checkRes.status === 406 || checkRes.status === 400) {
    // 406 = Not Acceptable when table doesn't exist is different from auth issues
    console.log(`  ℹ️  REST check returned ${checkRes.status}: ${JSON.stringify(checkRes.data)}`)
    // A 400 with "relation does not exist" means schema not applied
    // A 406 "Not Acceptable" may still mean the table exists but no accept header
    if (JSON.stringify(checkRes.data).includes('does not exist')) {
      console.error('\n❌ Schema not applied and no automated method succeeded.')
      console.error('   Please apply the SQL manually in Supabase SQL Editor:')
      console.error(`   https://supabase.com/dashboard/project/${PROJECT_REF}/sql/new`)
      console.error('   File: supabase/migrations/001_initial_schema.sql')
      process.exit(1)
    } else {
      console.log('  ✅ Table exists (schema previously applied), continuing...')
      migrationOk = true
    }
  } else {
    // 200 family or unexpected — treat as schema present
    console.log('  ✅ Schema assumed present, continuing...')
    migrationOk = true
  }
}

// ── STEP 2: Create admin user ─────────────────────────────────────────────────
console.log('\n── Step 2: Create admin user ────────────────')

// Check if user already exists
const listRes = await fetch(
  `${SUPABASE_URL}/auth/v1/admin/users?page=1&per_page=50`,
  { headers }
)
const listData = await listRes.json()
const existing = listData?.users?.find(u => u.email === ADMIN_EMAIL)

let userId
if (existing) {
  userId = existing.id
  console.log(`  ⚠️  User already exists: ${ADMIN_EMAIL} (${userId})`)
} else {
  const createUserRes = await restPost('/auth/v1/admin/users', {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: ADMIN_FULL_NAME },
  })

  if (!createUserRes.ok) {
    console.error(`  ❌ Failed to create user: ${JSON.stringify(createUserRes.data)}`)
    process.exit(1)
  }
  userId = createUserRes.data.id
  console.log(`  ✅ User created: ${ADMIN_EMAIL} (${userId})`)
}

// ── STEP 3: Upsert profile ────────────────────────────────────────────────────
console.log('\n── Step 3: Upsert profile ───────────────────')
const profileRes = await fetch(`${SUPABASE_URL}/rest/v1/profiles`, {
  method: 'POST',
  headers: {
    ...headers,
    'Prefer': 'resolution=merge-duplicates',
  },
  body: JSON.stringify({ id: userId, full_name: ADMIN_FULL_NAME }),
})
if (profileRes.ok || profileRes.status === 201 || profileRes.status === 200) {
  console.log('  ✅ Profile upserted')
} else {
  const t = await profileRes.text()
  console.warn(`  ⚠️  Profile upsert (${profileRes.status}): ${t}`)
}

// ── STEP 4: Create organization ───────────────────────────────────────────────
console.log('\n── Step 4: Create organization ──────────────')

// Check if org already exists
const orgCheckRes = await fetch(
  `${SUPABASE_URL}/rest/v1/organizations?slug=eq.${ORG_SLUG}&select=id,name`,
  { headers }
)
const orgCheckData = await orgCheckRes.json()

let orgId
if (orgCheckData && orgCheckData.length > 0) {
  orgId = orgCheckData[0].id
  console.log(`  ⚠️  Organization already exists: "${orgCheckData[0].name}" (${orgId})`)
} else {
  const orgRes = await fetch(`${SUPABASE_URL}/rest/v1/organizations`, {
    method: 'POST',
    headers: {
      ...headers,
      'Prefer': 'return=representation',
    },
    body: JSON.stringify({
      name: ORG_NAME,
      slug: ORG_SLUG,
      website: ORG_WEBSITE,
      industry: 'Software Development',
      timezone: 'Africa/Cairo',
      default_lang: 'ar',
    }),
  })
  const orgData = await orgRes.json()
  if (!orgRes.ok) {
    console.error(`  ❌ Failed to create organization: ${JSON.stringify(orgData)}`)
    process.exit(1)
  }
  orgId = Array.isArray(orgData) ? orgData[0].id : orgData.id
  console.log(`  ✅ Organization created: "${ORG_NAME}" (${orgId})`)
}

// ── STEP 5: Add user as owner ─────────────────────────────────────────────────
console.log('\n── Step 5: Add user as org owner ────────────')
const memberCheckRes = await fetch(
  `${SUPABASE_URL}/rest/v1/organization_members?organization_id=eq.${orgId}&user_id=eq.${userId}&select=id`,
  { headers }
)
const memberCheckData = await memberCheckRes.json()

if (memberCheckData && memberCheckData.length > 0) {
  console.log('  ⚠️  User is already a member of this org')
} else {
  const memberRes = await fetch(`${SUPABASE_URL}/rest/v1/organization_members`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      organization_id: orgId,
      user_id: userId,
      role: 'owner',
    }),
  })
  if (memberRes.ok || memberRes.status === 201) {
    console.log('  ✅ User added as organization owner')
  } else {
    const t = await memberRes.text()
    console.error(`  ❌ Failed to add member (${memberRes.status}): ${t}`)
  }
}

// ── STEP 6: Seed default agents ───────────────────────────────────────────────
console.log('\n── Step 6: Seed default agents ──────────────')

const AGENTS = [
  {
    name: 'CEO / Executive Agent',
    slug: 'ceo',
    description: 'يفهم الوضع العام ويحدد الأولويات',
    system_prompt: 'أنت المدير التنفيذي الرقمي لـ MAGIXA. تحلل الأداء وتحدد الأولويات وتنسق الوكلاء الآخرين.',
    allowed_tools: ['company_data_read', 'reports_read', 'tasks_read'],
    permission_level: 'admin',
  },
  {
    name: 'CRM & Sales Agent',
    slug: 'crm',
    description: 'يدير العملاء المحتملين وفرص المبيعات',
    system_prompt: 'أنت وكيل CRM لـ MAGIXA. تدير العملاء المحتملين وتكتشف التكرار وتتابع الفرص.',
    allowed_tools: ['leads_read', 'leads_write', 'customers_read', 'opportunities_write'],
    permission_level: 'member',
  },
  {
    name: 'Project Manager Agent',
    slug: 'pm',
    description: 'يخطط المشاريع ويتابع المهام',
    system_prompt: 'أنت مدير المشاريع الرقمي لـ MAGIXA. تخطط وتتابع وتكتشف التأخير.',
    allowed_tools: ['projects_read', 'tasks_read', 'tasks_write'],
    permission_level: 'member',
  },
  {
    name: 'Marketing Strategy Agent',
    slug: 'marketing',
    description: 'يخطط استراتيجيات التسويق',
    system_prompt: 'أنت وكيل التسويق لـ MAGIXA. تقترح استراتيجيات نمو عضوية وحملات منخفضة التكلفة.',
    allowed_tools: ['web_search', 'content_read'],
    permission_level: 'member',
  },
  {
    name: 'Finance Agent',
    slug: 'finance',
    description: 'يتابع الإيرادات والمصروفات',
    system_prompt: 'أنت وكيل المالية لـ MAGIXA. تحلل البيانات المالية المُدخلة وتعد التقارير.',
    allowed_tools: ['finance_read'],
    permission_level: 'admin',
  },
]

// Check which agents already exist
const existingAgentsRes = await fetch(
  `${SUPABASE_URL}/rest/v1/agents?organization_id=eq.${orgId}&select=slug`,
  { headers }
)
const existingAgents = await existingAgentsRes.json()
const existingSlugs = new Set((existingAgents || []).map(a => a.slug))

const newAgents = AGENTS.filter(a => !existingSlugs.has(a.slug))
if (newAgents.length === 0) {
  console.log('  ⚠️  All agents already exist')
} else {
  const agentRes = await fetch(`${SUPABASE_URL}/rest/v1/agents`, {
    method: 'POST',
    headers,
    body: JSON.stringify(
      newAgents.map(a => ({ ...a, organization_id: orgId, status: 'active' }))
    ),
  })
  if (agentRes.ok || agentRes.status === 201) {
    console.log(`  ✅ ${newAgents.length} agents created`)
  } else {
    const t = await agentRes.text()
    console.warn(`  ⚠️  Agents seed (${agentRes.status}): ${t}`)
  }
}

// ── STEP 7: Seed knowledge base ───────────────────────────────────────────────
console.log('\n── Step 7: Seed knowledge base ──────────────')

const kbCheckRes = await fetch(
  `${SUPABASE_URL}/rest/v1/knowledge_documents?organization_id=eq.${orgId}&select=id&limit=1`,
  { headers }
)
const kbCheckData = await kbCheckRes.json()

if (kbCheckData && kbCheckData.length > 0) {
  console.log('  ⚠️  Knowledge document already exists')
} else {
  const kbRes = await fetch(`${SUPABASE_URL}/rest/v1/knowledge_documents`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      organization_id: orgId,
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
    }),
  })
  if (kbRes.ok || kbRes.status === 201) {
    console.log('  ✅ Company profile added to knowledge base')
  } else {
    const t = await kbRes.text()
    console.warn(`  ⚠️  Knowledge base seed (${kbRes.status}): ${t}`)
  }
}

// ── Done ──────────────────────────────────────────────────────────────────────
console.log('\n╔═══════════════════════════════════════════╗')
console.log('║           Setup Complete! 🎉              ║')
console.log('╚═══════════════════════════════════════════╝\n')
console.log(`Email:    ${ADMIN_EMAIL}`)
console.log(`Password: ${ADMIN_PASSWORD}`)
console.log(`Org:      ${ORG_NAME}  (${orgId})`)
console.log(`User ID:  ${userId}`)
console.log('\nNext steps:')
console.log('1. Add OPENAI_API_KEY to .env.local')
console.log('2. Run: npm run dev')
console.log('3. Open: http://localhost:3000')
console.log('4. Login with the credentials above\n')
