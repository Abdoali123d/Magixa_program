# Production readiness and security operations

## Apply the security migration

The application repository contains ordered SQL migrations. After confirming a current Supabase backup, apply:

`supabase/migrations/002_security_hardening.sql`

Use the Supabase SQL Editor or the configured migration runner. Do not run it against a different Supabase project. The migration is additive and enables organization-scoped RLS for previously uncovered tables, tightens approval decisions, and limits integration/settings writes to organization admins.

After applying it, verify the policies in Supabase Database → Policies and test with at least:
- an owner/admin account;
- a regular organization member;
- a user who is not a member of the organization.

## Environment variables

Required for authenticated application data:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Required for AI features (at least one):
- `GROQ_API_KEY` (default provider; model `openai/gpt-oss-120b`)
- `OPENAI_API_KEY` (takes precedence when configured)

Never expose provider keys with a `NEXT_PUBLIC_` prefix. Rotate any key that has appeared in chat, logs, screenshots, or source control.

## Readiness

- `/api/health` reports whether required environment configuration is present. It deliberately does not reveal secrets or claim that provider credentials were authenticated.
- Vercel deployment state `READY` confirms the deployment build completed; it does not prove database migrations or external integrations are configured.
- Run `npm run typecheck`, `npm test`, `npm run lint`, and `npm run build` before promoting a release.

## Automation safety

AI-generated drafts and internal recommendations may be automated. External actions that send messages, publish content, spend money, alter customer data, invite team members, or modify production infrastructure must remain behind explicit human approval until the relevant provider integration, audit trail, idempotency, and rollback path are implemented and tested.
