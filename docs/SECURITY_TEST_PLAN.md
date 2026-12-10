# Supabase security hardening — pre-production test plan

This plan is separate from migration execution. Do not run the hardening migration against production until every test below passes in a disposable Supabase project.

## Known design decision: users with multiple organization memberships

The current application helper `resolveOrgId()` and SQL helper `get_user_org_id()` select the earliest membership by `joined_at`, with `id` as a deterministic tie-breaker. There is no explicit active-organization argument in these helpers. This means a user who belongs to multiple organizations is scoped to the earliest membership; it does not provide organization switching.

Before production, explicitly choose one model:
- **Single-organization accounts:** enforce and test that a user cannot hold memberships in multiple organizations.
- **Multi-organization accounts:** implement authenticated active-organization selection, validate it against `organization_members` on every request, and pass that validated organization context consistently into application queries and RLS policies. Never trust a client-supplied organization ID without checking membership.

Add a test user who belongs to both Org A and Org B. Verify the chosen model explicitly.

## Preconditions

1. Create a disposable Supabase project with the same Postgres/Supabase major versions as production.
2. Apply `001_initial_schema.sql`, then `002_security_hardening.sql`.
3. Create two test organizations (Org A and Org B).
4. Create three authenticated users: A-owner (owner of Org A), A-member (member of Org A), and B-owner (owner of Org B).
5. Ensure each user has a matching `public.profiles` row and `public.organization_members` row.
6. Seed disposable rows in all application tables, including finance, invitations, approvals, agents, executions, messages, integrations, notifications, and settings.
7. Use only disposable data. Never use real customer data or production credentials.

## Required role and tenant-isolation matrix

| Test | Expected result |
|---|---|
| A-owner and A-member query Org A | Only Org A rows are visible |
| A-owner/A-member query Org B rows by known UUID | Zero rows; no cross-tenant data |
| B-owner queries Org A rows | Zero rows |
| A-member reads or creates invitations | Denied / zero rows |
| A-member updates organization settings | Denied |
| A-member reads or changes integrations | Denied |
| A-member reads or changes system settings | Denied |
| A-member reads confidential knowledge docs | Denied |
| A-member reads non-confidential Org A knowledge docs | Allowed |
| A-member reads Org A finance | Denied |
| A-owner reads Org A finance | Allowed |
| A-member reads own Org A notifications | Allowed |
| A-member reads or updates own notification attached to Org B | Denied / zero rows |
| A-member reads or changes another user's notifications | Denied |
| A-member inserts an audit row attributed to another user or organization | Denied |
| A-member attempts to insert or modify agent system/assistant/tool messages or tool results | Denied |
| A-member attempts an approval decision | Denied |
| A-owner approves pending Org A request with matching hash | Status changes and one decision is recorded |
| A-owner approves with stale hash or expired request | Rejected; no decision row |
| Two concurrent owner decisions on one pending request | Exactly one succeeds; one decision row exists |
| Anonymous caller invokes decision/security-health RPC | Denied |
| User with two memberships | Matches the explicitly selected single-org or multi-org model |

## Cross-tenant relationship integrity (additional release blocker)

RLS on a child row does not automatically prove that every referenced parent row belongs to the same organization. The current schema uses single-column foreign keys for several relationships, while the write policies primarily validate the child's `organization_id`. Test these cases using known Org B UUIDs while authenticated as A-member:

| Test | Expected result |
|---|---|
| Create an Org A contact referencing an Org B customer or lead | Denied |
| Create an Org A sales opportunity referencing an Org B lead or customer | Denied |
| Create an Org A communication record referencing an Org B lead, customer, or contact | Denied |
| Create an Org A task referencing an Org B project or parent task | Denied |
| Update an existing Org A child row to reference an Org B parent | Denied |

Static schema review must confirm that these invariants are enforced by composite foreign keys, constraints, or trusted database triggers—not merely by hiding the parent row through RLS. If any test succeeds, treat it as a release blocker and add a migration that enforces same-organization references before production.

## Notification field integrity (additional release blocker)

The notification UPDATE policy scopes rows to the authenticated user's own organization, but row-level policy checks alone do not restrict which columns that user can change. Verify the effective table and column grants. The intended client operation is marking a notification as read; changing its title, body, link, owner, organization, or creation timestamp should not be possible. If current grants allow those changes, restrict UPDATE to the `is_read` column and verify the application still works.

## Simulating an authenticated user

Run each test in a separate transaction in the SQL editor, replacing the UUID with the relevant test user's auth.users ID. The role switch is essential: running as the SQL editor's postgres role bypasses RLS and does not test policies.

```sql
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '<AUTH_USER_UUID>', true);
SELECT auth.uid();
SELECT id, organization_id FROM public.leads;
ROLLBACK;
```

For a negative write test, execute the write inside a transaction and verify that Postgres raises an RLS/permission error. Roll back. Do not disable RLS to make a test pass.

## Approval RPC tests

Seed a pending Org A request with a future (or null) expires_at and a known parameters_hash. Call:

```sql
SELECT * FROM public.decide_approval_request(
  '<APPROVAL_REQUEST_UUID>', 'approved',
  'Disposable test approval', '<EXACT_PARAMETERS_HASH>'
);
```

Verify the request status becomes approved and exactly one matching row exists in approval_decisions. Repeat with a stale hash and an expired request; both must fail without inserting a decision. For concurrency, run two calls for the same pending request simultaneously from independent authenticated sessions. Exactly one call should succeed.

## Structural and policy review

Run as a database administrator in the disposable project:

```sql
SELECT tablename, rowsecurity FROM pg_tables
WHERE schemaname = 'public' ORDER BY tablename;

SELECT c.relname AS table_name, COUNT(p.polname)::int AS policy_count
FROM pg_class c LEFT JOIN pg_policy p ON p.polrelid = c.oid
WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
GROUP BY c.relname ORDER BY c.relname;

-- Inspect every surviving policy, including legacy policies from migration 001.
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

SELECT * FROM public.get_security_health();
```

Confirm all 23 application tables listed in migration 002 have RLS enabled. Review every policy returned by pg_policies, not just the new policies: permissive policies combine with OR, so an older broad policy can weaken a newer restrictive-looking policy. A nonzero policy count alone does not prove access is correct.

## Release gate

Do not mark this migration production-ready until:
- All tests have recorded evidence.
- Cross-organization reads and writes are denied.
- Finance, invitations, integrations, settings, confidential knowledge, notifications, and approval decisions enforce intended roles.
- Every surviving legacy and new RLS policy has been reviewed.
- Concurrent approval testing proves one winner.
- The single-org vs multi-org model is decided and tested.
- A production backup and rollback procedure are documented.
- The exposed Supabase service-role and Groq credentials have been rotated and old credentials revoked.

This is a test plan, not evidence that the migration has been executed or runtime behavior has passed.
