import 'server-only'
import { createClient } from '@supabase/supabase-js'

/**
 * Server-only Supabase service client.
 * Never import this module from a Client Component or expose its key to the browser.
 * Callers must authenticate the user and verify organization membership/role first.
 */
export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Supabase server-side execution credentials are not configured')
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  })
}
