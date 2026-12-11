# MAGIXA AI — architecture decisions

## ADR-001: organization membership model

**Status:** Accepted for the current release  
**Date:** 2026-12-11

### Decision

MAGIXA AI is a multi-tenant application: each organization has isolated business data, agents, settings, approvals, and team membership.

For the current release, each authenticated user account belongs to exactly one organization. This is an explicit **single-organization-per-account** model, not a single-tenant application. A user who needs a separate workspace must use a separate account until organization switching is implemented end-to-end.

### Why

- The current application and RLS helper resolve one organization per user by selecting the earliest membership.
- The dashboard and API do not yet carry a validated active-organization context consistently.
- Pretending to support multiple memberships before every query and policy uses a validated active organization risks cross-tenant data exposure or writes to the wrong workspace.
- Enforcing one membership per user makes the existing resolution deterministic and fail-closed.

### Enforcement

Migration `20261211000014_single_org_account_model.sql` checks for conflicting memberships and aborts without deleting or changing data if any user belongs to multiple organizations. It then adds a unique index on `organization_members.user_id`.

### Release requirements

1. Confirm the migration succeeds on a disposable database after migrations 001–013.
2. Confirm inserting a second organization membership for the same user is rejected.
3. Confirm separate users in separate organizations can still access only their own organization.
4. Confirm invitation acceptance handles an already-member user without creating a duplicate membership.
5. Do not advertise organization switching until a validated active-org context is implemented across server APIs, client navigation, and RLS policies, with cross-tenant tests.

### Reversal

Do not drop the unique index as an isolated change. A future multi-organization release must first ship and test active-organization selection, server-side membership validation, and matching RLS policies. Only then can the unique index be removed in a reviewed migration.
