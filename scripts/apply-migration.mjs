/**
 * MAGIXA AI — Migration Script
 * Applies the database schema to Supabase using the service role key.
 *
 * Usage:
 *   node scripts/apply-migration.mjs
 *
 * Requires SUPABASE_SERVICE_ROLE_KEY in .env.local
 */

import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dir = dirname(fileURLToPath(import.meta.url))

// Load env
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
  } catch {
    return {}
  }
}

const env = loadEnv()
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_ROLE_KEY = env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || SUPABASE_URL.includes('your-project')) {
  console.error('❌ NEXT_PUBLIC_SUPABASE_URL not set in .env.local')
  process.exit(1)
}

if (!SERVICE_ROLE_KEY || SERVICE_ROLE_KEY.includes('your-service-role')) {
  console.error('❌ SUPABASE_SERVICE_ROLE_KEY not set in .env.local')
  console.error('')
  console.error('To get your service role key:')
  console.error('1. Go to https://supabase.com/dashboard/project/hvtbzxfwgecjqpsokvwg/settings/api')
  console.error('2. Copy the "service_role" key (keep it secret)')
  console.error('3. Add it to .env.local as SUPABASE_SERVICE_ROLE_KEY=...')
  console.error('')
  console.error('Alternative: Apply the migration manually in Supabase SQL Editor:')
  console.error('https://supabase.com/dashboard/project/hvtbzxfwgecjqpsokvwg/sql/new')
  process.exit(1)
}

const sqlFile = join(__dir, '../supabase/migrations/001_initial_schema.sql')
const sql = readFileSync(sqlFile, 'utf8')

console.log('🚀 Applying MAGIXA AI schema to Supabase...')
console.log(`📡 Project: ${SUPABASE_URL}`)

// Use Supabase's internal SQL execution endpoint
const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'apikey': SERVICE_ROLE_KEY,
    'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
  },
  body: JSON.stringify({ query: sql }),
})

if (response.ok) {
  console.log('✅ Schema applied successfully!')
} else {
  // Try the pg endpoint directly
  const pgResponse = await fetch(`${SUPABASE_URL}/pg/query`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SERVICE_ROLE_KEY,
      'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
    },
    body: JSON.stringify({ query: sql }),
  })

  const text = await pgResponse.text()
  if (!pgResponse.ok) {
    console.log('')
    console.log('⚠️  Automated migration requires the SQL Editor.')
    console.log('Please apply the schema manually:')
    console.log('')
    console.log('1. Open: https://supabase.com/dashboard/project/hvtbzxfwgecjqpsokvwg/sql/new')
    console.log('2. Paste the contents of: supabase/migrations/001_initial_schema.sql')
    console.log('3. Click "Run"')
    console.log('')
    console.log('After that, run: node scripts/create-org.mjs')
  } else {
    console.log('✅ Schema applied successfully!')
  }
}
