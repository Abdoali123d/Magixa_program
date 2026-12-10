console.error('Automatic SQL execution is disabled. Supabase does not expose a generic SQL execution RPC by default.')
console.error('Use the Supabase CLI migration workflow or Dashboard SQL Editor after backup; apply to a TEST project first.')
process.exitCode = 1
