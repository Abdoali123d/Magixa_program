import { createServerClient } from '@supabase/ssr'
import { readFileSync } from 'node:fs'
import http from 'node:http'

const env = { ...process.env }
try {
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([^=]+)=(.*)$/)
    if (match && !env[match[1].trim()]) env[match[1].trim()] = match[2].trim()
  }
} catch {
  // CI may provide environment variables directly.
}

const email = env.E2E_TEST_EMAIL
const password = env.E2E_TEST_PASSWORD
if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY || !email || !password) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, E2E_TEST_EMAIL and E2E_TEST_PASSWORD before running this check.')
  process.exit(1)
}

const jar = new Map()
const supabase = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  cookies: {
    getAll: () => [...jar.entries()].map(([name, value]) => ({ name, value })),
    setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
  },
})
const wrong = await supabase.auth.signInWithPassword({ email, password: 'intentionally-wrong-password' })
console.log('WRONG_LOGIN status=', wrong.error?.status, 'hasError=', !!wrong.error)
const { data, error } = await supabase.auth.signInWithPassword({ email, password })
console.log('SIGNIN_ERROR=', error ? 'yes' : 'no', 'HAS_SESSION=', !!data.session)
if (error || !data.session) process.exit(1)

function rawGet(path, cookieHeader) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: 'localhost', port: Number(env.E2E_APP_PORT || 3000), path, method: 'GET', headers: cookieHeader ? { Cookie: cookieHeader } : {} },
      (res) => {
        let body = ''
        res.on('data', chunk => { body += chunk })
        res.on('end', () => resolve({ status: res.statusCode, location: res.headers.location ?? '(none)', body }))
      }
    )
    req.on('error', reject)
    req.end()
  })
}
const cookieHeader = [...jar.entries()].map(([key, value]) => `${key}=${value}`).join('; ')
const dashboard = await rawGet('/dashboard', cookieHeader)
console.log('DASHBOARD STATUS=', dashboard.status, 'HAS_SIDEBAR=', dashboard.body.includes('مركز الذكاء'))
const unauthenticatedApi = await rawGet('/api/dashboard/stats', null)
console.log('API_NO_AUTH STATUS=', unauthenticatedApi.status, 'LOCATION=', unauthenticatedApi.location)
const authenticatedApi = await rawGet('/api/dashboard/stats', cookieHeader)
console.log('API_WITH_AUTH STATUS=', authenticatedApi.status)
