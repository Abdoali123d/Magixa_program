# Existing MAGIXA Supabase project — safe migration adoption

**Status: read-only inspection complete; no database write has been performed.**

This runbook exists because the hosted MAGIXA Supabase project already contains application tables and real records, while its Supabase migration-history API currently returns an empty migration list. Do not treat an empty history as an empty database.

## Read-only baseline snapshot (2026-12-11)

The hosted `public` schema was inspected with table/column metadata only.

- 23 of 23 tables created by `20261208215956_initial_schema.sql` are present.
- The live catalog exposes the same 23 baseline table names and the inspected application columns include expected baseline fields. This is not proof of complete baseline equivalence: exact types, nullability, defaults, enum definitions, constraints, indexes, triggers, functions, grants, and policies must all be compared before migration repair.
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
3. Compare the complete hosted schema with `20261208215956_initial_schema.sql`: tables, column types, enum types and values, nullability, defaults, primary/foreign/unique/check constraints, indexes, functions, triggers, RLS flags, policies, grants, and extensions. Use an isolated local/shadow database with only the baseline migration to compare the baseline itself; use the full `db diff` output to inspect the remaining 002–016 changes. Resolve any unexpected baseline difference before recording the baseline. Do not infer that the schema is identical from the column-name check alone.
4. **Only when the comparison proves that migration 001 is already fully present**, record that baseline in Supabase's migration history without executing its SQL again:
   ```bash
   supabase migration repair 20261208215956 --status applied --remote
   ```
   This command changes the migration-history table only; it does not apply or repair schema SQL. The baseline migration version is `20261208215956`, matching the first 14-digit prefix in the checked-in filename.
5. Preview the remaining migrations:
   ```bash
   supabase db push --dry-run --remote
   ```
   The preview must list only the timestamped migrations `20261211000002` through `20261211000016`, in order. If it proposes 001, unexpected migrations, a reset, or destructive DDL, stop and reconcile the baseline.
6. Review the dry-run output and the SQL, then take a fresh backup. Applying migrations 002–016 to this existing project is a **production database change** and requires explicit release approval. After approval, only one operator should execute:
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
| 015 | Adds organization-scoped knowledge-document access; confidential documents remain owner/admin only |
| 016 | Completes organization/profile/team reads, CRM relationship-table policies, approval visibility, notification column grants, integration access, invitation metadata access, and system-settings policies |

## Explicit stop conditions

- No direct execution of the advisory's five `ENABLE ROW LEVEL SECURITY` statements without the matching policies and grants.
- No manual pasting of migrations into the hosted SQL editor without tracking and verification.
- No `supabase db reset`, destructive recreation of tables, or replacement of existing organization/user data.
- Do not run migration 011 until migrations 002–010 have been reviewed and verified; it depends on their roles, helper functions, triggers, task schema, and approval tables. Apply migrations 012–013 only after the invitation schema and RLS policies from migrations 002–003 are verified. Apply migration 014 only after confirming the single-organization-per-account decision and checking that no user has multiple memberships. Migration 013 revokes direct authenticated invitation writes and routes creation/acceptance through the atomic RPCs.
- Keep scheduled automation inactive in Production until migration 011 is applied and its tests pass. Keep invitation acceptance disabled until migration 012 is applied and its email-binding/replay tests pass. The Vercel deployment alone does not create the database tables or RPCs these features depend on.

## Tooling note

`scripts/apply-migration.mjs` intentionally exits with a message explaining that generic SQL execution is disabled. Keep this fail-closed behavior; do not add a shortcut that silently executes SQL against the configured production project.

## Fresh catalog verification addendum (2026-12-11)

A second live catalog pass was completed using read-only Supabase queries. It confirmed the project is active and healthy, contains 23 public application tables, and has an empty migration ledger. The visible row counts are: organizations 1, profiles 2, organization_members 1, agents 5, knowledge_documents 1; the remaining listed application tables currently report zero rows. No data was changed.

The live trigger inventory currently shows only the eight `update_updated_at()` timestamp triggers on agents, approval_requests, content_items, customers, financial_transactions, leads, projects, and tasks. The tenant-reference enforcement triggers defined in migration 003 are not present in this live trigger inventory. The three live public helper functions still have no configured `search_path`; their definitions remain SECURITY DEFINER for the two organization lookup helpers. The Security Advisor still reports the five RLS-disabled tables, the two anon-callable SECURITY DEFINER helpers, leaked-password protection disabled, the notifications auth-initplan warning, and overlapping permissive agent SELECT policies.

The live catalog also confirms the notifications table currently has a broad table-level UPDATE grant; migration 003's intended column-only `is_read` update grant is not in effect. This must be corrected only after the app's notification read/write paths and policy matrix have been tested.

A reusable, strictly read-only SQL preflight has been added at `scripts/live-supabase-preflight.sql`. It inventories RLS, policy coverage, SECURITY DEFINER functions and search paths, notification grants, triggers, migration history, and foreign keys. It is diagnostic only; it does not apply any security change.

**Important clarification:** the current project has one organization membership row and no evidence of duplicate memberships from the table summary, but this does not authorize migration 014 until the duplicate check is run against the full membership data and the application model is validated. Likewise, 23 matching table names do not prove that baseline 001 can safely be marked applied.

### Feature-migration presence check (same read-only session)

The hosted schema was also checked against the objects introduced by later migrations:

- The live `agents` table contains **5** distinct seeded slugs: `ceo`, `crm`, `finance`, `marketing`, and `pm`. Migration 009 defines 15 specialist agents, so the other 10 are not currently provisioned in this hosted organization. The 15 definitions in Git are not evidence that all 15 are live.
- The live public schema does not currently contain the tables introduced by migrations 007, 008, and 011: `marketing_campaigns`, `ai_usage_limits`, `automation_runs`, `automation_events`, `approval_action_executions`, and `automation_task_effects`. Therefore marketing-campaign persistence, database-backed AI quotas, and the new approval-backed automation engine are not yet installed in this hosted database.
- Migration 012/013 invitation RPCs and migration 014's one-membership-per-user unique index are also not evidenced in the live migration ledger; they must not be assumed available.
- The live membership table currently reports one row, one distinct user, and zero users with multiple memberships. This is only a current data snapshot; the duplicate-membership assertion in migration 014 still must be run as part of a controlled migration preflight.
- The live project contains one organization. The 5 existing agents are baseline records, not proof that the 15-agent specialist registry is fully provisioned.

This confirms that the production database is still substantially behind the feature migrations even though the CI disposable database can apply all 14 migrations. Do not enable automation or claim the specialist suite is live until the feature migrations are safely adopted and verified.


## Latest migration-chain reconciliation (2026-12-11)

The active hardening branch now contains migrations **001–016**, not 001–014. The repository README and this adoption runbook must stay aligned with that complete chain. The hosted project still has no migration ledger table, so none of migrations 002–016 can be assumed applied.

A fresh read-only catalog query on the hosted project reconfirmed the critical blockers:

- RLS remains disabled on `agent_messages`, `communication_records`, `invitations`, `sales_opportunities`, and `system_settings`.
- Eight RLS-enabled tables have zero policies: `agent_executions`, `approval_decisions`, `contacts`, `integrations`, `knowledge_documents`, `organization_members`, `organizations`, and `profiles`. These are fail-closed for ordinary client access, but application flows may fail until intended policies are installed and verified.
- `get_user_org_id()` and `get_user_role(uuid)` remain SECURITY DEFINER with no configured `search_path`; both are executable by `anon` in the current catalog. `update_updated_at()` also has no configured `search_path`.
- Broad table-level grants remain on sensitive tables, including notifications. The intended column-only notification update policy is not live.
- The migration ledger relation `supabase_migrations.schema_migrations` is currently absent; this is not evidence that the schema is empty.

This update is documentation only. No hosted database mutation, migration repair, credential rotation, or deployment was performed. Continue with a verified restorable backup, complete baseline schema comparison, isolated Supabase dry-run, and authenticated role-matrix tests before any production migration approval.


## Final migration readiness marker (2026-12-11)

Migration 016 now creates public.magixa_schema_version and records 20261211000016 only after all access-policy statements in that migration succeed. RLS is enabled, and table access is revoked from PUBLIC, anon, and authenticated; only service_role receives SELECT. The setup script checks this marker and the feature tables before it creates any user or organization, and the isolated migration smoke test verifies both marker presence and its private grants.

This marker is a repository migration-chain completion signal, not proof that the hosted production schema is safe. It must appear only after the ordered migration chain is applied. The existing production project still requires the backup, full baseline comparison, dry-run, and explicit release approval described above.
