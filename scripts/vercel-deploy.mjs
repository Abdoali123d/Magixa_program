/**
 * MAGIXA AI — Full Vercel Deploy via REST API
 * No CLI needed — bypasses SSL issues.
 *
 * Usage: node scripts/vercel-deploy.mjs <VERCEL_TOKEN>
 *
 * Get token: https://vercel.com/account/tokens → Create Token
 */
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'

const __dir = dirname(fileURLToPath(import.meta.url))
const TOKEN = process.argv[2]

if (!TOKEN) {
  console.log(`
╔══════════════════════════════════════════╗
║   MAGIXA AI — Vercel Auto Deploy         ║
╚══════════════════════════════════════════╝

محتاج Vercel Token:
  1. افتح https://vercel.com/account/tokens
  2. Create Token → اسم: MAGIXA → Full Account
  3. انسخ التوكن

ثم شغّل:
  node scripts/vercel-deploy.mjs eyXXXXXXX
`)
  process.exit(1)
}

// ── Load .env.local ───────────────────────────────────────────
function loadEnv() {
  const env = {}
  try {
    readFileSync(join(__dir, '../.env.local'), 'utf8').split('\n').forEach(line => {
      const t = line.trim()
      if (!t || t.startsWith('#')) return
      const eq = t.indexOf('=')
      if (eq === -1) return
      env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim()
    })
  } catch {}
  return env
}
const ENV = loadEnv()

// ── Vercel API helper ─────────────────────────────────────────
async function api(path, method = 'GET', body) {
  const r = await fetch(`https://api.vercel.com${path}`, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const d = await r.json()
  if (!r.ok) throw new Error(`${method} ${path} → ${d.error?.message || JSON.stringify(d).slice(0, 200)}`)
  return d
}

console.log('\n🚀 MAGIXA AI — Vercel Deploy Started\n')

try {
  // 1. Verify token
  const { user } = await api('/v2/user')
  console.log(`✅ Logged in as: ${user.email} (@${user.username})`)

  // 2. Create or get project
  let project
  try {
    project = await api(`/v9/projects/magixa-ai`)
    console.log(`✅ Project exists: ${project.name}`)
  } catch {
    console.log('📦 Creating new project...')
    project = await api('/v9/projects', 'POST', {
      name: 'magixa-ai',
      framework: 'nextjs',
      publicSource: false,
      gitRepository: {
        type: 'github',
        repo: 'Abdoali123d/Magixa_program',
      },
    })
    console.log(`✅ Project created: ${project.name} (${project.id})`)
  }

  const projectId = project.id

  // 3. Set all environment variables
  console.log('\n🔧 Configuring environment variables...')

  // Groq key - trim spaces
  const groqKey = (ENV.GROQ_API_KEY || '').trim()

  const envVars = [
    {
      key: 'NEXT_PUBLIC_SUPABASE_URL',
      value: ENV.NEXT_PUBLIC_SUPABASE_URL || 'https://hvtbzxfwgecjqpsokvwg.supabase.co',
      type: 'plain',
      target: ['production', 'preview', 'development'],
    },
    {
      key: 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
      value: ENV.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      type: 'plain',
      target: ['production', 'preview', 'development'],
    },
    {
      key: 'SUPABASE_SERVICE_ROLE_KEY',
      value: ENV.SUPABASE_SERVICE_ROLE_KEY,
      type: 'encrypted',
      target: ['production', 'preview', 'development'],
    },
    {
      key: 'GROQ_API_KEY',
      value: groqKey,
      type: 'encrypted',
      target: ['production', 'preview', 'development'],
    },
    {
      key: 'NEXT_PUBLIC_APP_URL',
      value: `https://magixa-ai.vercel.app`,
      type: 'plain',
      target: ['production'],
    },
  ]

  // Get existing env vars to avoid duplicate errors
  const existing = await api(`/v9/projects/${projectId}/env`)
  const existingMap = {}
  for (const e of (existing.envs || [])) {
    existingMap[`${e.key}_${e.target?.join(',')}`] = e.id
  }

  for (const v of envVars) {
    if (!v.value) { console.log(`  ⚠️  Skipped: ${v.key} (empty)`); continue }

    const existingId = existingMap[`${v.key}_${v.target.join(',')}`]
    if (existingId) {
      // Update existing
      await api(`/v9/projects/${projectId}/env/${existingId}`, 'PATCH', {
        value: v.value, type: v.type,
      })
      console.log(`  🔄 Updated: ${v.key}`)
    } else {
      await api(`/v9/projects/${projectId}/env`, 'POST', v)
      console.log(`  ✅ Set: ${v.key}`)
    }
  }

  // 4. Trigger production deployment from GitHub
  console.log('\n🚢 Triggering production deployment...')

  const deploy = await api('/v13/deployments', 'POST', {
    name: 'magixa-ai',
    target: 'production',
    gitSource: {
      type: 'github',
      ref: 'main',
      repo: 'Abdoali123d/Magixa_program',
    },
    projectId,
  })

  const deployUrl = deploy.url || `magixa-ai.vercel.app`

  console.log(`
╔══════════════════════════════════════════╗
║   ✅ Deployment Triggered!               ║
╚══════════════════════════════════════════╝

🌐 URL:    https://${deployUrl}
📊 Status: ${deploy.readyState || 'BUILDING'}
🔗 Dashboard: https://vercel.com/${user.username}/magixa-ai

Build يستغرق ~2-3 دقائق.
بعد ما يخلص افتح: https://${deployUrl}

البيانات:
  Email:    admin@magixa.tech
  Password: Magixa2024!
`)

} catch (err) {
  console.error(`\n❌ Error: ${err.message}\n`)

  if (err.message.includes('not_authorized') || err.message.includes('403')) {
    console.log('Token غير صالح أو صلاحيات ناقصة. تأكد من Full Account scope.')
  } else if (err.message.includes('fetch')) {
    console.log('مشكلة اتصال — تأكد من الإنترنت.')
  }

  process.exit(1)
}
