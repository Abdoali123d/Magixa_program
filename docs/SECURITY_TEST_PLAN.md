# Supabase security hardening — pre-production test plan

This plan is separate from migration execution. Do not run the hardening migration against production until every test below passes in a disposable Supabase project.

## Known design decision: users with multiple organization memberships

The current application helper `resolveOrgId()` and SQL helper `get_user_org_id()` both select the earliest `joined_at` membership. There is no explicit active-organization argument in these helpers. This is deterministic, but it means a user who belongs to multiple organizations is effectively scoped to the earliest membership; it does not provide organization switching. Before production, product ownership must explicitly choose one of these models:

- **Single-organization accounts:** enforce and test that a user cannot hold memberships in multiple organizations; or
- **Multi-organization accounts:** implement an authenticated active-organization selection that is validated against `organization_members` on every request and pass that organization context into every query/RLS policy. Never trust a client-supplied organization ID without checking membership.

Add a test user who belongs to both Org A and Org B. Verify the chosen model explicitly. Do not interpret the current deterministic earliest-membership behavior as proof that multi-organization switching works.
