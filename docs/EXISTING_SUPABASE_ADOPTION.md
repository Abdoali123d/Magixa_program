# Existing MAGIXA Supabase project — safe migration adoption

**Status: read-only inspection complete; no database write has been performed.**

This runbook exists because the hosted MAGIXA Supabase project already contains application tables and real records, while its Supabase migration-history API currently returns an empty migration list. Do not treat an empty history as an empty database.

## Read-only baseline snapshot (2026-12-11)

The hosted `public` schema was inspected with table/column metadata only.

- 23 of 23 tables created by `20261208215956_initial_schema.sql` are present.
- The column-name comparison found no missing baseline column names, but five additional live columns were identified: `approval_requests.risk_level`, `leads.contact_name`, `leads.created_at`, `leads.email`, and `integrations.encrypted_credentials`. These appear additive; their full type/default/constraint compatibility still requires inspection.
- The current RLS state differs from the fully hardened state: these five tables have RLS disabled:
  - `public.invitations`
  - `public.agent_messages`
  - `public.sales_opportunities`
  - `public.communication_records`
  - `public.system_settings`
- The remote migration-history list is empty.
- A deeper read-only catalog inspection found **eight additional tables with RLS enabled but zero policies**: `agent_executions`, `approval_decisions`, `contacts`, `integrations`, `knowledge_documents`, `organization_members`, `organizations`, and `profiles`. These tables are fail-closed for client roles, but client-facing flows that expect direct reads may be unavailable until the intended policies are adopted.
- The `anon` and `authenticated` roles have broad table-level grants in the current project. RLS is therefore the essential row-access boundary: the five tables with RLS disabled are the immediate exposure concern; do not assume table grants alone protect them.
- The current `get_user_org_id`, `get_user_role`, and `update_updated_at` functions have no fixed `search_path` in their live catalog configuration. Migration 002 is intended to harden the organization helpers; the timestamp trigger function also needs fixed-path verification before release.
- The Supabase Security Advisor also reports that `get_user_org_id()` and `get_user_role(uuid)` are executable by `anon` as SECURITY DEFINER functions. Revoke anonymous/public execution while preserving only the authenticated execution required by the RLS policies, after validating the complete policy dependency graph.
- Leaked-password protection is disabled in Supabase Auth and should be enabled before public onboarding.
- The existing notifications policy triggers an RLS initialization-plan performance warning; replace repeated auth function calls with scalar subqueries when rebuilding the policy set.
- The existing agents table has overlapping permissive SELECT policies; consolidate them after verifying the effective role matrix.
- The database contains existing organization, profile, membership, agent, and knowledge-document records.

## Vercel environment inventory (2026-12-11)

A names-only Vercel environment inventory was checked without decrypting secrets:

- Supabase URL/key and database connection variables are configured for **Production**, not Preview or Development.
- `GROQ_API_KEY` is configured for Production, Preview, and Development.
- `MAGIXA_AUTOMATION_ENABLED` is not present in the project environment inventory. The automation dispatch route therefore remains fail-closed because it requires the exact value `true`.
- Do not copy Production database/service credentials into Preview by default. Create a dedicated non-production Supabase project or obtain a separately scoped key set before authenticated Preview testing. Never expose a service-role/secret key through a `NEXT_PUBLIC_` variable.

This is strong evidence that the initial schema was installed manually (or outside the Supabase migration tracker), but matching table and column names alone does **not** prove identical data types, defaults, constraints, indexes, functions, triggers, policies, or grants. The initial schema must be compared completely before the baseline is recorded as applied.

## Required adoption procedure

1. **Back up the existing project first.** Use the Supabase dashboard backup/export facility or a verified `pg_dump` backup. Confirm that the backup can be read/restored. Never run a reset on this project.
2. Link the repository checkout to the existing project and collect read-only schema evidence:
   ```bash
   supabase link --project-ref hvtbzxfwgecjqpsokvwg
   supabase migration list --remote
   supabase db dump --remote -f /tmp/magixa-remote-schema.sql
   supabase db diff --remote --schema public,extensions
   ```
   Both `db dump` and `db diff` are inspection steps; do not apply their output.
3. Compare the complete hosted schema with `20261208215956_initial_schema.sql`: tables, column types, enum types and values, nullability, defaults, primary/foreign/unique/check constraints, indexes, functions, triggers, RLS flags, policies, grants, and extensions. Use an isolated local/shadow database with only the baseline migration to compare the baseline itself; use the full `db diff` output to inspect the remaining 002–013 changes. Resolve any unexpected baseline difference before recording the baseline. Do not infer that the schema is identical from the column-name check alone.
4. **Only when the comparison proves that migration 001 is already fully present**, record that baseline in Supabase's migration history without executing its SQL again:
   ```bash
   supabase migration repair 20261208215956 --status applied --remote
   ```
   This command changes the migration-history table only; it does not apply or repair schema SQL. The baseline migration version is `20261208215956`, matching the first 14-digit prefix in the checked-in filename.
5. Preview the remaining migrations:
   ```bash
   supabase db push --dry-run --remote
   ```
   The preview must list only the timestamped migrations `20261211000002` through `20261211000014`, in order. If it proposes 001, unexpected migrations, a reset, or destructive DDL, stop and reconcile the baseline.
6. Review the dry-run output and the SQL, then take a fresh backup. Applying migrations 002–014 to this existing project is a **production database change** and requires explicit release approval. After approval, only one operator should execute:
   ```bash
   supabase db push --remote
   supabase migration list --remote
   ```
7. Run the verification matrix in `docs/SECURITY_TEST_PLAN.md` with separate authenticated owner, admin, and member sessions. Structural checks alone are not runtime authorization tests.

## Migration responsibilities

| Migration | Purpose |
|---|---|
| 001 | Existing baseline schema — do not execute again when already present |
| 002 | RLS policies, approval RPC and security-health inventory |
| 003 | Same-organization relationship triggers and notification column grants |
| 004 | Explicit application-table RLS policies |
| 005 | Restrict approval writes to the atomic decision RPC |
| 006 | Hide agent prompts/tool definitions from ordinary members |
| 007 | Marketing campaign table and permissions |
| 008 | Atomic per-member AI request quotas |
| 009 | Provision the 15 specialist agents for each organization |
| 010 | Private agent history, server-only writes, and helper-function grants |
| 011 | Hourly automation records and idempotent approved internal task execution |
| 012 | Email-bound, one-time team invitation acceptance; automatic email delivery is not configured |
| 013 | Atomic team-seat reservations with an organization-scoped advisory lock; removes direct client invitation writes |
| 014 | Enforces the current single-organization-per-account model; aborts if existing duplicate memberships are found |

## Explicit stop conditions

- No direct execution of the advisory's five `ENABLE ROW LEVEL SECURITY` statements without the matching policies and grants.
- No manual pasting of migrations into the hosted SQL editor without tracking and verification.
- No `supabase db reset`, destructive recreation of tables, or replacement of existing organization/user data.
- Do not run migration 011 until migrations 002–010 have been reviewed and verified; it depends on their roles, helper functions, triggers, task schema, and approval tables. Apply migrations 012–013 only after the invitation schema and RLS policies from migrations 002–003 are verified. Apply migration 014 only after confirming the single-organization-per-account decision and checking that no user has multiple memberships. Migration 013 revokes direct authenticated invitation writes and routes creation/acceptance through the atomic RPCs.
- Keep scheduled automation inactive in Production until migration 011 is applied and its tests pass. Keep invitation acceptance disabled until migration 012 is applied and its email-binding/replay tests pass. The Vercel deployment alone does not create the database tables or RPCs these features depend on.

## Tooling note

`scripts/apply-migration.mjs` intentionally exits with a message explaining that generic SQL execution is disabled. Keep this fail-closed behavior; do not add a shortcut that silently executes SQL against the configured production project.
