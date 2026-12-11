-- MAGIXA AI hosted Supabase preflight (READ ONLY)
-- Run with psql against the target project after taking a restorable backup.
-- This script intentionally contains SELECT statements only. It does not enable
-- RLS, alter grants, change migration history, or mutate application data.
\echo '1) Public table inventory and row estimates'
SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled,
       c.reltuples::bigint AS estimated_rows
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
ORDER BY c.relname;

\echo '2) Tables with RLS disabled'
SELECT c.relname AS table_name
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity
ORDER BY c.relname;

\echo '3) RLS-enabled tables with no policies'
SELECT c.relname AS table_name
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity
  AND NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid)
ORDER BY c.relname;

\echo '4) Public SECURITY DEFINER functions and configured search_path'
SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS arguments,
       p.prosecdef AS security_definer, p.proconfig
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.prosecdef
ORDER BY p.proname;

\echo '5) Public functions without a fixed search_path'
SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS arguments,
       p.prosecdef AS security_definer, p.proconfig
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND NOT COALESCE(p.proconfig::text LIKE '%search_path=%', false)
ORDER BY p.proname;

\echo '6) Notification table and column-level UPDATE grants'
SELECT grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name = 'notifications'
ORDER BY grantee, privilege_type;
SELECT grantee, column_name, privilege_type
FROM information_schema.column_privileges
WHERE table_schema = 'public' AND table_name = 'notifications'
  AND privilege_type = 'UPDATE'
ORDER BY grantee, column_name;

\echo '7) Public triggers'
SELECT event_object_table, trigger_name, event_manipulation,
       action_timing, action_statement
FROM information_schema.triggers
WHERE trigger_schema = 'public'
ORDER BY event_object_table, trigger_name;

\echo '8) Remote Supabase migration ledger'
SELECT version, name
FROM supabase_migrations.schema_migrations
ORDER BY version;

\echo '9) Foreign keys that connect business rows to organization-owned parent rows'
SELECT conrelid::regclass AS source_table, conname,
       pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'f'
  AND connamespace = 'public'::regnamespace
ORDER BY source_table::text, conname;

-- IMPORTANT:
-- Compare this output with the complete checked-in baseline and migrations.
-- Catalog inventory alone cannot prove data compatibility or authorize a push.
