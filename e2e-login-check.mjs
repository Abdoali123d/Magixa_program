import { createServerClient } from '@supabase/ssr'
import { readFileSync } from 'node:fs'
import http from 'node:http'

const env = {}
for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([^=]+)=(.*)$/)
  if (m) env[m[1].trim()] = m[2].trim()
}

const jar = new Map()
const supabase = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  cookies: {
    getAll: () => [...jar.entries()].map(([name, value]) => ({ name, value })),
    setAll: (list) => { list.forEach(({ name, value }) => jar.set(name, value)) },
  },
})

const wrong = await supabase.auth.signInWithPassword({ email: 'admin@magixa.tech', password: 'WrongPass123!' })
console.log('WRONG_LOGIN status=', wrong.error?.status, 'msg=', wrong.error?.message)

const { data, error } = await supabase.auth.signInWithPassword({
  email: 'admin@magixa.tech',
  password: 'Magixa2024!',
})
console.log('SIGNIN_ERROR=', error ? error.message : 'none', 'HAS_SESSION=', !!data.session)

function rawGet(path, cookieHeader) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: 'localhost', port: 3000, path, method: 'GET', headers: cookieHeader ? { Cookie: cookieHeader } : {} },
      (res) => {
        let body = ''
        res.on('data', (c) => { body += c })
        res.on('end', () => resolve({ status: res.statusCode, location: res.headers.location ?? '(none)', body }))
      }
    )
    req.on('error', reject)
    req.end()
  })
}

const cookieHeader = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ')

const dashRes = await rawGet('/dashboard', cookieHeader)
console.log('DASHBOARD STATUS=', dashRes.status, 'HAS_SIDEBAR=', dashRes.body.includes('مركز الذكاء'))

const apiNoAuth = await rawGet('/api/dashboard/stats', null)
console.log('API_NO_AUTH STATUS=', apiNoAuth.status, 'LOCATION=', apiNoAuth.location)

const apiAuth = await rawGet('/api/dashboard/stats', cookieHeader)
console.log('API_WITH_AUTH STATUS=', apiAuth.status)
