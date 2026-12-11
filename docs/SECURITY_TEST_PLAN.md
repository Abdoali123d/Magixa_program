# Supabase security hardening — pre-production test plan

This plan is separate from migration execution. Do not run the hardening migration against production until every test below passes in a disposable Supabase project.

## Accepted design decision: single organization per account

MAGIXA AI is multi-tenant: each organization has isolated business data. For this release, each authenticated user account belongs to exactly one organization. Active organization switching is not supported until a validated organization context is implemented across every server API, dashboard flow, and RLS policy.

Migration `20261211000014_single_org_account_model.sql` checks for existing multi-organization memberships and aborts without changing data if any are found, then enforces uniqueness on `organization_members.user_id`. The current hosted project inspection found one membership row for one user and no duplicate memberships.

Required tests:
- A user cannot be inserted as a member of a second organization.
- Distinct users in Org A and Org B remain isolated.
- An invited user can accept one invitation exactly once.
- An already-member user cannot create a second membership through invitation acceptance.

Do not remove the unique index until a separately reviewed multi-organization implementation passes the active-org and cross-tenant test matrix.

## Preconditions

1. Create a disposable Supabase project with the same Postgres/Supabase major versions as production.
2. Apply `20261208215956_initial_schema.sql`, then `20261211000002_security_hardening.sql`, `20261211000003_tenant_integrity_and_notification_grants.sql`, `20261211000004_application_table_policies.sql`, `20261211000005_lock_approval_writes_to_rpc.sql`, `20261211000006_restrict_agent_prompt_visibility.sql`, `20261211000007_marketing_campaigns.sql`, `20261211000008_ai_usage_quotas.sql`, `20261211000009_seed_specialist_agents.sql`, `20261211000010_agent_history_privacy_and_helper_grants.sql`, `20261211000011_automation_engine_and_approved_task_execution.sql`, `20261211000012_team_invitation_acceptance.sql`, then `20261211000013_atomic_team_seat_reservations.sql`, and finally `20261211000014_single_org_account_model.sql`.
3. Create two test organizations (Org A and Org B).
4. Create four authenticated users: A-owner (owner of Org A), A-member (member of Org A), B-owner (owner of Org B), and invited-user (not yet a member of either organization).
5. Ensure the first three users have matching `public.profiles` and `public.organization_members` rows. Create a `public.profiles` row for invited-user but do not create a membership before the invitation-acceptance test.
6. Seed disposable rows in all application tables, including finance, invitations, approvals, agents, executions, messages, integrations, notifications, settings, marketing campaigns, automation runs/events, and approved action executions.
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
| A-member reads `agents` rows or `system_prompt` / `allowed_tools` | Denied; owner/admin can read/manage agent definitions |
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
| A-member reads own agent execution history | Allowed |
| A-member reads another member's execution by known UUID | Zero rows / denied |
| A-member reads messages for another member's execution by known UUID | Zero rows / denied |
| A-member inserts, updates, or deletes agent executions/messages directly | Denied; trusted server route only |
| A-owner/admin reads all organization agent executions and transcripts | Allowed |
| A-member attempts an approval decision | Denied |
| A-owner approves pending Org A request with matching hash | Status changes and one decision is recorded |
| A-owner approves with stale hash or expired request | Rejected; no decision row |
| Two concurrent owner decisions on one pending request | Exactly one succeeds; one decision row exists |
| Anonymous caller invokes decision/security-health RPC | Denied |
| User with two memberships | Matches the explicitly selected single-org or multi-org model |

## Agent execution history privacy (migration 010)

Agent execution rows contain prompts and operational metadata; message rows contain user and assistant transcripts. The intended visibility is private to the initiating member, with owner/admin oversight across the organization. The web API's service-role read is explicitly filtered for members, and direct PostgREST reads must enforce the same boundary through RLS.

Only the authenticated server-side chat route may create or update execution/message records after verifying the signed-in user, organization membership, agent status, and agent role. The browser's authenticated role must not insert, update, or delete these records.

| Test | Expected result |
|---|---|
| A-member selects own execution | Allowed |
| A-member selects another A-member's execution by known UUID | Zero rows / denied |
| A-member selects messages belonging to another A-member's execution | Zero rows / denied |
| A-member inserts, updates, or deletes execution/message rows directly | Denied |
| A-owner/admin selects any Org A execution and transcript | Allowed |
| Service-role chat route creates and completes a validated execution | Allowed |
| Anonymous calls `get_user_org_id()` or `get_user_role(uuid)` | Execute denied |
| Authenticated RLS policies call `get_user_org_id()` and `get_user_role(uuid)` | Execute allowed |
| `update_updated_at()` has a fixed `search_path` | Confirmed in `pg_proc.proconfig` |

Inspect helper grants and function configuration as a database administrator:

```sql
SELECT
  p.proname,
  p.prosecdef,
  p.proconfig,
  has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_can_execute
FROM pg_proc AS p
JOIN pg_namespace AS n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('get_user_org_id', 'get_user_role', 'update_updated_at')
ORDER BY p.proname;
```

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

## Application table access tests (migration 004)

Migration 004 adds explicit organization-scoped CRUD for leads, customers, projects, and tasks; owner/admin-only finance access; and a restricted content lifecycle.

| Test | Expected result |
|---|---|
| Org A member reads/creates/updates/deletes Org A leads, customers, projects, tasks | Allowed, subject to same-org reference triggers |
| Org A member attempts any of those operations against Org B rows | Denied / zero rows |
| Org A member reads Org A finance | Denied |
| Org A owner/admin reads and writes Org A finance | Allowed |
| Legacy `members_see_org_content` policy exists before migration 004 | Migration 004 drops it; only restricted draft/review write policies remain |
| Org A member reads Org A content | Allowed |
| Org A member creates content with status draft/review and own created_by | Allowed |
| Org A member inserts or changes content status to approved/scheduled/published | Denied |
| Org A member updates/deletes existing approved/scheduled/published content | Denied |
| Org A member creates content attributed to a different user | Denied |
| Authenticated direct PostgREST requests bypassing API routes | Same RLS restrictions apply |

The content API now accepts only draft/review. Content approval and publishing remain unavailable until a trusted approval-to-content transition is implemented; do not loosen the policy to make those statuses writable directly.

## Tenant-reference and notification-grant tests (migration 003)

After applying migration 003 in the disposable project, test all of the following as A-member using valid Org B identifiers. Each cross-tenant write must fail with a foreign-key/constraint error; same-organization references must continue to work.

| Test | Expected result |
|---|---|
| Create/update an Org A contact referencing an Org B customer or lead | Denied |
| Create/update an Org A opportunity referencing an Org B lead or customer | Denied |
| Create/update an Org A communication record referencing an Org B lead, customer, or contact | Denied |
| Create/update an Org A project referencing an Org B customer | Denied |
| Create/update an Org A task referencing an Org B project or parent task | Denied |
| Create/update an Org A finance transaction referencing an Org B project | Denied |
| Create/update an Org A agent execution referencing an Org B agent | Denied |
| Create/update an Org A approval referencing an Org B agent or execution | Denied |
| Create/update an Org A audit row referencing an Org B agent | Denied |
| Assign or attribute an Org A lead/opportunity/task/content/finance/communication/invitation/member/knowledge/settings/approval/execution/audit row to a user who belongs only to Org B | Denied |
| Create/update an Org A approval decision authored by a user who belongs only to Org B | Denied |
| Create/update the same records with same-organization parent and member references | Allowed, subject to the table's RLS role policy |
| Create/update an Org A notification addressed to a user who belongs only to Org B | Denied |
| Authenticated user updates own notification `is_read` | Allowed |
| Authenticated user updates notification title/body/link/user_id/organization_id/created_at | Denied by column privileges |
| Anonymous user updates notification | Denied |

The migration uses SECURITY DEFINER trigger functions with a fixed `search_path`; it validates approval-decision authors through the parent approval request because that child table has no `organization_id` column. Inspect their owners and definitions in the disposable database. Confirm that trigger functions are not directly executable by `PUBLIC`, `anon`, or `authenticated`, while triggers still execute for normal writes. Existing foreign keys remain responsible for referential existence and ON DELETE behavior.

Check effective privileges as an administrator:

```sql
SELECT grantee, table_name, privilege_type, is_grantable
FROM information_schema.table_privileges
WHERE table_schema = 'public' AND table_name = 'notifications'
ORDER BY grantee, privilege_type;

SELECT grantee, table_name, column_name, privilege_type, is_grantable
FROM information_schema.column_privileges
WHERE table_schema = 'public' AND table_name = 'notifications'
ORDER BY grantee, column_name, privilege_type;
```

Verify that `authenticated` has column-level UPDATE on `is_read` only and no table-level UPDATE grant. Confirm the normal notification read/mark-as-read UI still works after this privilege change.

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

## Agent prompt visibility (migration 006)

Migration 001 created a broad `members_see_agents` SELECT policy. Because `agents` contains `system_prompt` and `allowed_tools`, this exposed internal agent instructions to every organization member. Migration 006 drops that policy and leaves the existing owner/admin `admin_manage_agents` policy as the only direct access path.

| Test | Expected result |
|---|---|
| A-member selects any row from `agents` | Denied / zero rows |
| A-owner/admin selects and manages own-org agents | Allowed |
| A-member attempts to create an agent execution through the current direct policy path | Denied until a trusted agent-execution path is implemented |
| A-member queries Org B agent by known UUID | Denied / zero rows |

The application now routes specialist execution through a server-side authenticated API: it validates the user, organization membership, agent status and minimum role; reads organization data with the user's RLS-scoped client; and writes execution history using the service-role client only after those checks. Verify this with separate member and owner/admin sessions. Never restore member-wide agent SELECT or direct browser writes to execution/message tables.

## Marketing campaign isolation (migration 007)

Migration 007 adds persisted campaigns with organization-scoped row policies. Members can read and create campaigns in their resolved organization. The creator can edit/delete their own campaign; owners/admins can edit/delete any campaign in that organization. The `created_by` and `organization_id` values are not client-editable after insertion; UPDATE is granted only on campaign business fields.

| Test | Expected result |
|---|---|
| A-member lists Org A campaigns | Only Org A campaigns are returned |
| A-member creates an Org A campaign attributed to self | Allowed |
| A-member creates a campaign with another user's `created_by` | Denied |
| A-member updates/deletes a campaign they created in Org A | Allowed |
| A-member updates/deletes another member's Org A campaign | Denied; API returns 403 and database policy blocks direct PostgREST writes |
| A-owner/admin updates/deletes any Org A campaign | Allowed |
| A-member attempts to change `organization_id` or `created_by` | Denied by column privileges |
| A-member updates or deletes Org B campaign by known UUID | Zero rows changed |
| B-owner reads Org A campaign by known UUID | Zero rows |
| Anonymous caller reads or writes campaigns | Denied |
| Campaign end date is earlier than start date | Rejected by API validation and database CHECK |
| Same-org campaign operations through direct PostgREST | Same RLS and column-grant restrictions apply |

Verify that `authenticated` has SELECT/INSERT/DELETE plus UPDATE on only `name, objective, platform, status, start_date, end_date, notes`; no table-level UPDATE grant should be present. Confirm the creator trigger and updated_at trigger work after applying migrations 001–007.

## Approval write-path hardening (migration 005)

| Test | Expected result |
|---|---|
| Authenticated owner/admin directly updates `approval_requests.status` | Denied by table privileges |
| Authenticated owner/admin directly inserts `approval_decisions` | Denied by table privileges |
| Authenticated owner/admin calls `decide_approval_request` with exact hash on a pending, unexpired request | Allowed; status and decision row commit atomically |
| Member, anonymous, or cross-organization caller invokes the RPC | Denied |
| Expired request is submitted through the API | HTTP 410; API does not perform a direct status UPDATE |
| Two concurrent decisions for one request | Exactly one succeeds |

Migration 005 makes the RPC SECURITY DEFINER. In the disposable database, verify its owner is the trusted migration/database owner, its fixed `search_path` is intact, and only `authenticated` has EXECUTE. Do not grant authenticated users direct UPDATE on approval_requests or INSERT on approval_decisions. Expired requests may retain database status `pending` until a trusted cleanup job is added; the expiry timestamp remains authoritative and the RPC rejects them.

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
- Migrations 001–013 have been applied to a disposable Supabase project in order, and all tests have recorded evidence.
- Cross-organization reads and writes are denied, including child-row foreign-key references and cross-org user assignments.
- Finance, invitations, integrations, settings, confidential knowledge, notifications (including column-level UPDATE grants), and approval decisions enforce intended roles.
- Every surviving legacy and new RLS policy has been reviewed.
- Concurrent approval testing proves one winner.
- The single-org vs multi-org model is decided and tested.
- A production backup and rollback procedure are documented.
- The exposed Supabase service-role and Groq credentials have been rotated and old credentials revoked.
- Migration 012 invitation acceptance has been tested for wrong-email rejection, correct-email acceptance, single-use replay rejection, existing-membership role preservation, and concurrent attempts.

This is a test plan, not evidence that the migration has been executed or runtime behavior has passed.

## Automated migration smoke test (GitHub Actions)

Every CI run now provisions a disposable PostgreSQL 17 service, creates a minimal Supabase-compatible `auth` schema and roles, and applies all 13 timestamped migrations in order using `scripts/test-migrations.sh`. The smoke suite in `scripts/migration-smoke.sql` verifies the 29-table RLS inventory, organization isolation, owner/member access boundaries, agent-history privacy, service-role-only action RPC grants, approval decision flow, idempotent task creation, retry attempt counts, automation event leases, and four-seat team invitation authorization. `scripts/test-team-invite-concurrency.sh` races two independent PostgreSQL sessions for the final team seat and asserts exactly one invitation is reserved.

This CI database is an isolated ephemeral container. Passing it validates SQL installation and the covered database behaviors on vanilla PostgreSQL 17; it does not prove the hosted Supabase project's exact configuration, data-dependent edge cases, provider credentials, or runtime behavior on the live project. The full owner/admin/member and multi-tenant test plan still needs to be run against a disposable Supabase project before applying migrations to Production.

## Scheduled company automation and approved task execution (migration 011)

The scheduled entrypoint is a Vercel Schedules private function configured for every hour in `Africa/Cairo`. It must run only when `VERCEL_ENV=production`; Preview and local schedule invocations must return without database mutations. The current automation rule is intentionally narrow: detect non-blocked, non-deleted leads with an eligible active follow-up status and a last-contact timestamp at least 72 hours old, then create one internal `create_task` approval proposal. No message, external call, publication, financial transaction, or delete action is permitted.

| Test | Expected result |
|---|---|
| Preview or local schedule event | No writes to any organization table |
| Production schedule event | One scheduled run record per organization and Cairo-hour key |
| Lead has a blocked or soft-deleted flag | No follow-up proposal |
| Lead's status is not an eligible follow-up status | No follow-up proposal |
| Lead was contacted within the last 72 hours | No follow-up proposal |
| Eligible stale lead without an existing event | One automation event and one pending approval request |
| Same lead/contact timestamp is scanned by overlapping schedules | Exactly one event and one approval request |
| Worker crashes after approval insert but before linking event | Retry reuses the approval with the unique event-key index |
| Approval is pending or rejected | No task is created |
| Approval is approved by owner/admin with unchanged parameters hash | Exactly one internal task is created |
| Approved action payload hash differs from stored hash | No task is created |
| Approved task has an assignee from another organization | No task is created |
| Approved task references a project in another organization | No task is created |
| Scheduled worker retries a successfully executed approval | Existing task is returned; no duplicate task |
| Authenticated member directly inserts/updates automation state | Denied |
| Authenticated non-admin reads automation runs/events/action executions | Denied / zero rows |
| Authenticated owner/admin reads their organization's automation activity | Allowed |
| Automation action executor is invoked by anon/authenticated | Execute denied; service_role only |
| Automation action type is anything other than `create_task` | Skipped; no external side effect |

The scheduler and engine are deliberately idempotent. The approval row is locked during execution, and `automation_task_effects.approval_request_id` is unique. A retry may resume a failed action, but a completed effect cannot create a second task. The first implementation is a rule-based hourly supervisor, not continuous real-time monitoring or a fully autonomous agent planner.

Vercel Schedules was announced as public beta on November 5, 2026. Hobby includes up to 5,000 schedule runs per month; an hourly schedule is about 720 runs in a typical 30-day month. Verify current team usage and platform state before relying on this limit. The schedule only becomes active when a deployment containing the static schedule configuration is promoted to the relevant environment. See the official [Vercel Schedules announcement](https://vercel.com/changelog/vercel-schedules-is-now-in-public-beta).

## AI endpoint authorization and usage controls

The AI chat, message-generation, and lead-idea endpoints require an authenticated organization member. After request validation and before any paid provider call, they consume a persistent quota through `consume_ai_request()`. Migration 008 stores one atomic counter per organization/user: 30 configured AI requests per fixed 10-minute window anchored to that user's first request. The private counter table has no direct client grants; only the SECURITY DEFINER RPC can change it.

| Test | Expected result |
|---|---|
| Anonymous caller invokes each AI endpoint | HTTP 401 |
| Authenticated user with no organization membership invokes each AI endpoint | HTTP 403 |
| Authenticated member's first 30 configured AI requests in a 10-minute window | Allowed |
| The 31st request in the same window | HTTP 429 with Retry-After |
| Concurrent requests that cross the quota boundary | No more than 30 receive allowance |
| Request after the window expires | Counter resets and request is allowed |
| Authenticated caller directly reads/writes `ai_usage_limits` | Denied |
| `get_security_health()` inventory after migration 008 | Includes `ai_usage_limits` with RLS enabled and its deny-all policy counted |
| Anonymous caller invokes `consume_ai_request()` | Denied |
| Quota RPC errors or returns malformed data | AI endpoint fails closed with HTTP 503 |
| Invalid request rejected by Zod | Rejected before quota consumption |
| AI provider is not configured and a demo fallback is returned | No provider quota consumed |

The quota is per organization/user, shared across the three AI endpoints. It is a usage guard, not an exact cost meter; token-based budgets and spend alerts remain separate future controls.


## Team invitations and atomic seat reservations (migrations 012–013)

Migration 012 adds `accept_organization_invitation(token)`. Migration 013 adds `create_team_invitation(email, role)`, serializes seat reservations and acceptance with a transaction-scoped organization advisory lock, and revokes direct client INSERT/UPDATE/DELETE privileges on invitation rows. The API requires an authenticated account, and the database function verifies that the authenticated user's normalized email exactly matches the invited email. The function locks the invitation row, creates membership once, preserves an existing membership role rather than silently upgrading it, and marks the invitation consumed atomically. The Team UI returns a one-time acceptance link for an owner/admin to share manually; automatic email delivery is not configured.

| Test | Expected result |
|---|---|
| Anonymous caller invokes invitation acceptance | Rejected |
| Authenticated user with an email different from the invitation | Rejected; no membership created and invitation remains pending |
| Authenticated user with the exact invited email accepts a valid invite | One membership is created with the invited role; invitation is marked accepted |
| The same token is accepted again | Rejected; no second membership or role change |
| Existing member accepts another invite for the same organization | Existing role is preserved; no privilege escalation |
| Two concurrent attempts use the same invitation token | Exactly one succeeds |
| Ordinary member creates or reads invitation records | Denied by the invitation RLS policies |
| Owner/admin creates an invitation for a duplicate active email | RPC rejects the duplicate |
| Owner/admin creates an invitation for an email already in the organization | RPC rejects the duplicate membership |
| Ordinary member calls `create_team_invitation()` directly | Rejected by database role check |
| Authenticated client directly INSERTs/UPDATEs/DELETEs invitation rows | Denied by table privileges; only RPCs may mutate them |
| Two simultaneous requests reserve the final seat | Exactly one succeeds; the other receives `team_capacity_reached` |
| Active members plus unexpired pending invitations already equal four | Additional invitations are rejected |
| Accepting a valid pending invitation at exactly four reserved seats | Allowed; pending seat becomes active without increasing total reservations |
| Organization reaches four active seats including pending invitations | Additional invitations are rejected |
| Invitation link delivery | Owner/admin copies and shares link manually; no automatic email is sent |

The SQL smoke suite tests role enforcement and capacity; `scripts/test-team-invite-concurrency.sh` opens two real PostgreSQL sessions to race for the final seat. These tests belong in the disposable Supabase project before migrations 012–013 are applied to Production.
