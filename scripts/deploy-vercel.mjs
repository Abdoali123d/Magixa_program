/**
 * MAGIXA AI — Vercel Auto Deploy Script
 *
 * يتصل بـ Vercel API ويعمل الـ deploy تلقائياً.
 *
 * الاستخدام:
 *   node scripts/deploy-vercel.mjs <VERCEL_TOKEN>
 *
 * للحصول على Token:
 *   1. vercel.com → Settings → Tokens → Create Token
 *   2. شغّل: node scripts/deploy-vercel.mjs eyXXXXX
 */

import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dir = dirname(fileURLToPath(import.meta.url))

const VERCEL_TOKEN = process.argv[2]

if (!VERCEL_TOKEN) {
  console.log('')
  console.log('════════════════════════════════════════')
  console.log('  MAGIXA AI — Vercel Deploy')
  console.log('════════════════════════════════════════')
  console.log('')
  console.log('محتاج Vercel Token. اتبع الخطوات:')
  console.log('')
  console.log('1. افتح: https://vercel.com/account/tokens')
  console.log('2. اضغط "Create Token"')
  console.log('3. اسم التوكن: MAGIXA-AI')
  console.log('4. Scope: Full Account')
  console.log('5. انسخ التوكن')
  console.log('')
  console.log('ثم شغّل:')
  console.log('  node scripts/deploy-vercel.mjs eyXXXXXXX')
  console.log('')
  process.exit(1)
}

// Load env
function loadEnv() {
  try {
    const f = readFileSync(join(__dir, '../.env.local'), 'utf8')
    const env = {}
    for (const line of f.split('\n')) {
      const t = line.trim()
      if (!t || t.startsWith('#')) continue
      const eq = t.indexOf('=')
      if (eq === -1) continue
      env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim()
    }
    return env
  } catch { return {} }
}

const env = loadEnv()

console.log('\n🚀 MAGIXA AI — Vercel Deploy\n')

// Step 1: Check if project exists or create it
async function apiCall(path, method = 'GET', body) {
  const res = await fetch(`https://api.vercel.com${path}`, {
    method,
    headers: {
      'Authorization': `Bearer ${VERCEL_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json()
  if (!res.ok) {
    throw new Error(`Vercel API ${method} ${path}: ${data.error?.message ?? JSON.stringify(data)}`)
  }
  return data
}

try {
  // Get user info
  const user = await apiCall('/v2/user')
  console.log(`✅ Connected as: ${user.user.email}`)

  // Check if project exists
  let project
  try {
    project = await apiCall(`/v9/projects/magixa-ai`)
    console.log(`✅ Project found: ${project.name}`)
  } catch {
    // Create project
    console.log('📦 Creating project...')
    project = await apiCall('/v9/projects', 'POST', {
      name: 'magixa-ai',
      framework: 'nextjs',
      gitRepository: {
        type: 'github',
        repo: 'Abdoali123d/Magixa_program',
      },
    })
    console.log(`✅ Project created: ${project.name}`)
  }

  // Set environment variables
  console.log('\n🔧 Setting environment variables...')

  const envVars = [
    { key: 'NEXT_PUBLIC_SUPABASE_URL',    value: env.NEXT_PUBLIC_SUPABASE_URL,    target: ['production', 'preview', 'development'] },
    { key: 'NEXT_PUBLIC_SUPABASE_ANON_KEY', value: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, target: ['production', 'preview', 'development'] },
    { key: 'SUPABASE_SERVICE_ROLE_KEY',   value: env.SUPABASE_SERVICE_ROLE_KEY,   target: ['production', 'preview', 'development'], type: 'sensitive' },
    { key: 'GROQ_API_KEY',               value: env.GROQ_API_KEY,               target: ['production', 'preview', 'development'], type: 'sensitive' },
    { key: 'OPENAI_API_KEY',             value: env.OPENAI_API_KEY,             target: ['production', 'preview', 'development'], type: 'sensitive' },
    { key: 'NEXT_PUBLIC_APP_URL',        value: `https://${project.name}.vercel.app`, target: ['production'] },
  ]

  for (const v of envVars) {
    if (!v.value) {
      console.log(`  ⚠️  Skipped ${v.key} (empty)`)
      continue
    }
    try {
      await apiCall(`/v9/projects/${project.id}/env`, 'POST', {
        key: v.key,
        value: v.value,
        target: v.target,
        type: v.type === 'sensitive' ? 'encrypted' : 'plain',
      })
      console.log(`  ✅ ${v.key}`)
    } catch (e) {
      // May already exist — try update
      try {
        const existing = await apiCall(`/v9/projects/${project.id}/env`)
        const found = existing.envs?.find(e => e.key === v.key)
        if (found) {
          await apiCall(`/v9/projects/${project.id}/env/${found.id}`, 'PATCH', {
            value: v.value,
            target: v.target,
          })
          console.log(`  🔄 Updated ${v.key}`)
        }
      } catch {
        console.log(`  ⚠️  Could not set ${v.key}: ${e.message}`)
      }
    }
  }

  // Trigger deployment
  console.log('\n🚢 Triggering deployment...')
  const deployment = await apiCall('/v13/deployments', 'POST', {
    name: 'magixa-ai',
    gitSource: {
      type: 'github',
      ref: 'main',
      repoId: project.link?.repoId,
    },
    projectId: project.id,
    target: 'production',
  })

  console.log('\n════════════════════════════════════════')
  console.log('  ✅ Deployment triggered!')
  console.log('════════════════════════════════════════')
  console.log('')
  console.log(`URL: https://${deployment.url ?? project.name + '.vercel.app'}`)
  console.log(`Status: ${deployment.readyState ?? 'BUILDING'}`)
  console.log('')
  console.log('تابع الـ build على:')
  console.log(`https://vercel.com/${user.user.username}/${project.name}`)
  console.log('')

} catch (err) {
  console.error('\n❌ Error:', err.message)
  console.log('')
  console.log('الحل الأسهل — افتح vercel.com وافعلها manually:')
  console.log('1. vercel.com → Add New Project')
  console.log('2. Import: Abdoali123d/Magixa_program')
  console.log('3. أضف Environment Variables من .env.local')
  console.log('4. Deploy')
  process.exit(1)
}
