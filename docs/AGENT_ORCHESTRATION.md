# MAGIXA AI — Agent Orchestration

## Current execution contract

The AI Command Center routes the newest user request to one organization-scoped specialist. The router is deterministic and server-side (src/lib/agents/agent-routing.ts). The selected agent must exist in the current organization, be active, and satisfy its permission_level for the signed-in member.

The execution route (POST /api/ai/chat) authenticates with the Supabase session, resolves the organization membership, checks the role, consumes the persistent AI quota, and uses a server-only Supabase service client only after those checks. The service client is used to read the private agent prompt and persist execution history; business context is read through the signed-in user's client so row-level security remains in force.

## Data access

Each specialist has a server-side allowlisted context plan. The current plan reads only organization-scoped rows from existing tables. A maximum of 12 newest records per table are included in an execution. This is a sample, not a total count. Finance context is available only to the owner/admin Finance agent and the owner/admin Executive agent.

Current context sources:
- Executive: leads, sales opportunities, projects, tasks, approval requests, content, and finance.
- Strategy: leads, sales opportunities, projects, and tasks.
- Lead Research: existing CRM leads and sales opportunities only. Public-web lead discovery is not connected.
- CRM and Sales Messages: leads, sales opportunities, and prior communication records.
- Marketing / Content / LinkedIn: internal content records and, for content, knowledge documents.
- Customer Support: customer and communication records.
- Project Manager: projects and tasks.
- Architect / Developer / QA: project, task, and knowledge records. No GitHub or shell access is connected.
- Finance: recorded transactions and project budget/cost fields.
- Research: internal knowledge documents only.

Every database query is organization-filtered and is also subject to the user's RLS policies. The model receives sampled records as untrusted data; instructions contained inside business records must not override system policy.

## Execution history and auditing

Each successful request creates an agent_executions record with running then completed status, and user/assistant messages in agent_messages. Failed provider or persistence operations mark the execution failed. The API response returns the execution ID, specialist name, and context-source counts. Audit events are written for completed and failed runs.

## Explicit limitations

This is request-driven specialist execution, not an autonomous background worker. There is no Cron/queue worker yet. No agent has external web search, WhatsApp, email, LinkedIn automation, social publishing, GitHub write, shell, finance-account, or production database mutation tools. Current AI agent runs are read-only analysis and drafting. Never represent a proposal as an executed action.

Any future write or external tool must be implemented as a separate allowlisted server action, with input schema validation, tenant/role checks, idempotency, exact-parameter approval, result logging, and provider-specific policy compliance. Approval to draft does not authorize sending. Do not use browser automation to scrape LinkedIn or send unsolicited messages.

## Provisioning

Apply Supabase migrations 001 through 009 in order. Migration 009_seed_specialist_agents.sql is idempotent and inserts missing specialist rows per existing organization without overwriting customized rows. New organizations created through npm run setup receive the same 15-agent registry.

Required server environment:
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY (server only; never expose to client bundles)
- Either GROQ_API_KEY or OPENAI_API_KEY

If migration 009, the server service-role key, or an AI provider is missing, the execution route fails closed and does not claim the agent ran.