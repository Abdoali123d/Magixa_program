-- =============================================================
-- MAGIXA AI — Initial Database Schema
-- Migration: 001_initial_schema
-- =============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================
-- ORGANIZATIONS
-- =============================================================
CREATE TABLE organizations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  logo_url      TEXT,
  website       TEXT,
  industry      TEXT,
  timezone      TEXT NOT NULL DEFAULT 'Africa/Cairo',
  default_lang  TEXT NOT NULL DEFAULT 'ar' CHECK (default_lang IN ('ar', 'en')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- PROFILES (extends auth.users)
-- =============================================================
CREATE TABLE profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name   TEXT NOT NULL DEFAULT '',
  avatar_url  TEXT,
  phone       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- ORGANIZATION MEMBERS
-- =============================================================
CREATE TYPE member_role AS ENUM ('owner', 'admin', 'member');

CREATE TABLE organization_members (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role            member_role NOT NULL DEFAULT 'member',
  invited_by      UUID REFERENCES auth.users(id),
  joined_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

-- =============================================================
-- INVITATIONS
-- =============================================================
CREATE TABLE invitations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email           TEXT NOT NULL,
  role            member_role NOT NULL DEFAULT 'member',
  token           TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  invited_by      UUID NOT NULL REFERENCES auth.users(id),
  expires_at      TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '7 days'),
  accepted_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- AGENTS
-- =============================================================
CREATE TYPE agent_status AS ENUM ('active', 'disabled', 'error');

CREATE TABLE agents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  slug            TEXT NOT NULL,
  description     TEXT,
  status          agent_status NOT NULL DEFAULT 'active',
  system_prompt   TEXT NOT NULL,
  allowed_tools   TEXT[] NOT NULL DEFAULT '{}',
  permission_level member_role NOT NULL DEFAULT 'member',
  last_active_at  TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, slug)
);

-- =============================================================
-- AGENT EXECUTIONS
-- =============================================================
CREATE TYPE execution_status AS ENUM ('running', 'completed', 'failed', 'cancelled');

CREATE TABLE agent_executions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  agent_id        UUID NOT NULL REFERENCES agents(id),
  initiated_by    UUID NOT NULL REFERENCES auth.users(id),
  status          execution_status NOT NULL DEFAULT 'running',
  input           JSONB NOT NULL DEFAULT '{}',
  output          JSONB,
  error_message   TEXT,
  tokens_used     INTEGER,
  started_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at    TIMESTAMPTZ
);

-- =============================================================
-- AGENT MESSAGES (conversation history)
-- =============================================================
CREATE TABLE agent_messages (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id    UUID NOT NULL REFERENCES agent_executions(id) ON DELETE CASCADE,
  role            TEXT NOT NULL CHECK (role IN ('system', 'user', 'assistant', 'tool')),
  content         TEXT NOT NULL,
  tool_name       TEXT,
  tool_arguments  JSONB,
  tool_result     JSONB,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- APPROVAL REQUESTS
-- =============================================================
CREATE TYPE approval_status AS ENUM ('pending', 'approved', 'rejected', 'expired', 'changes_requested');
CREATE TYPE risk_level AS ENUM ('low', 'medium', 'high', 'critical');

CREATE TABLE approval_requests (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id    UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  agent_id           UUID REFERENCES agents(id),
  execution_id       UUID REFERENCES agent_executions(id),
  initiated_by       UUID NOT NULL REFERENCES auth.users(id),
  action_type        TEXT NOT NULL,
  action_description TEXT NOT NULL,
  parameters         JSONB NOT NULL DEFAULT '{}',
  parameters_hash    TEXT NOT NULL,  -- sha256 of parameters — invalidated if changed
  risk_level         risk_level NOT NULL DEFAULT 'medium',
  reason             TEXT NOT NULL,
  expected_outcome   TEXT NOT NULL,
  external_service   TEXT,
  status             approval_status NOT NULL DEFAULT 'pending',
  expires_at         TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- APPROVAL DECISIONS
-- =============================================================
CREATE TABLE approval_decisions (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  approval_request_id  UUID NOT NULL REFERENCES approval_requests(id) ON DELETE CASCADE,
  decided_by           UUID NOT NULL REFERENCES auth.users(id),
  decision             TEXT NOT NULL CHECK (decision IN ('approved', 'rejected', 'changes_requested')),
  notes                TEXT,
  decided_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- AUDIT LOGS
-- =============================================================
CREATE TABLE audit_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_id        UUID REFERENCES auth.users(id),
  agent_id        UUID REFERENCES agents(id),
  action          TEXT NOT NULL,
  resource_type   TEXT NOT NULL,
  resource_id     UUID,
  metadata        JSONB DEFAULT '{}',
  ip_address      INET,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- LEADS
-- =============================================================
CREATE TYPE lead_status AS ENUM (
  'NEW', 'RESEARCHED', 'QUALIFIED', 'CONTACTED', 'REPLIED',
  'INTERESTED', 'MEETING_REQUESTED', 'PROPOSAL_SENT', 'NEGOTIATION',
  'WON', 'LOST', 'NOT_INTERESTED', 'FOLLOW_UP_LATER'
);

CREATE TABLE leads (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  business_name     TEXT NOT NULL,
  business_category TEXT,
  location          TEXT,
  website           TEXT,
  phone             TEXT,
  phone_normalized  TEXT,  -- E.164 format for deduplication
  email             TEXT,
  domain_normalized TEXT,  -- for deduplication
  contact_name      TEXT,
  source_url        TEXT,
  potential_problem TEXT,
  suggested_service TEXT,
  status            lead_status NOT NULL DEFAULT 'NEW',
  confidence_score  SMALLINT CHECK (confidence_score BETWEEN 0 AND 100),
  score             SMALLINT CHECK (score BETWEEN 0 AND 100),
  researched_at     TIMESTAMPTZ,
  last_contacted_at TIMESTAMPTZ,
  notes             TEXT,
  is_blocked        BOOLEAN NOT NULL DEFAULT false,
  blocked_reason    TEXT,
  assigned_to       UUID REFERENCES auth.users(id),
  created_by        UUID REFERENCES auth.users(id),
  deleted_at        TIMESTAMPTZ,  -- soft delete
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- CUSTOMERS
-- =============================================================
CREATE TABLE customers (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  company_name    TEXT NOT NULL,
  industry        TEXT,
  website         TEXT,
  address         TEXT,
  notes           TEXT,
  created_by      UUID REFERENCES auth.users(id),
  deleted_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- CONTACTS
-- =============================================================
CREATE TABLE contacts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  customer_id     UUID REFERENCES customers(id) ON DELETE SET NULL,
  lead_id         UUID REFERENCES leads(id) ON DELETE SET NULL,
  full_name       TEXT NOT NULL,
  title           TEXT,
  email           TEXT,
  phone           TEXT,
  whatsapp        TEXT,
  linkedin_url    TEXT,
  is_primary      BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- SALES OPPORTUNITIES
-- =============================================================
CREATE TABLE sales_opportunities (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id     UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id             UUID REFERENCES leads(id) ON DELETE SET NULL,
  customer_id         UUID REFERENCES customers(id) ON DELETE SET NULL,
  title               TEXT NOT NULL,
  description         TEXT,
  value_egp           NUMERIC(12, 2),
  probability         SMALLINT CHECK (probability BETWEEN 0 AND 100),
  status              lead_status NOT NULL DEFAULT 'NEW',
  expected_close_date DATE,
  assigned_to         UUID REFERENCES auth.users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- COMMUNICATION RECORDS
-- =============================================================
CREATE TABLE communication_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id         UUID REFERENCES leads(id) ON DELETE SET NULL,
  customer_id     UUID REFERENCES customers(id) ON DELETE SET NULL,
  contact_id      UUID REFERENCES contacts(id) ON DELETE SET NULL,
  channel         TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email', 'phone', 'linkedin', 'in_person', 'other')),
  direction       TEXT NOT NULL CHECK (direction IN ('outbound', 'inbound')),
  summary         TEXT NOT NULL,
  outcome         TEXT,
  recorded_by     UUID REFERENCES auth.users(id),
  communicated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- PROJECTS
-- =============================================================
CREATE TYPE project_status AS ENUM ('planning', 'active', 'on_hold', 'completed', 'cancelled');
CREATE TYPE priority_level AS ENUM ('low', 'medium', 'high', 'urgent');

CREATE TABLE projects (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  customer_id      UUID REFERENCES customers(id) ON DELETE SET NULL,
  name             TEXT NOT NULL,
  description      TEXT,
  scope            TEXT,
  status           project_status NOT NULL DEFAULT 'planning',
  priority         priority_level NOT NULL DEFAULT 'medium',
  start_date       DATE,
  deadline         DATE,
  budget_egp       NUMERIC(12, 2),
  actual_cost_egp  NUMERIC(12, 2),
  created_by       UUID REFERENCES auth.users(id),
  deleted_at       TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- TASKS
-- =============================================================
CREATE TYPE task_status AS ENUM ('todo', 'in_progress', 'review', 'done', 'cancelled');

CREATE TABLE tasks (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id       UUID REFERENCES projects(id) ON DELETE CASCADE,
  parent_task_id   UUID REFERENCES tasks(id) ON DELETE SET NULL,
  title            TEXT NOT NULL,
  description      TEXT,
  status           task_status NOT NULL DEFAULT 'todo',
  priority         priority_level NOT NULL DEFAULT 'medium',
  assigned_to      UUID REFERENCES auth.users(id),
  due_date         DATE,
  completed_at     TIMESTAMPTZ,
  created_by       UUID REFERENCES auth.users(id),
  deleted_at       TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- CONTENT ITEMS
-- =============================================================
CREATE TYPE content_status AS ENUM ('draft', 'review', 'approved', 'scheduled', 'published', 'archived');
CREATE TYPE social_platform AS ENUM ('facebook', 'instagram', 'linkedin', 'tiktok', 'threads');

CREATE TABLE content_items (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  platform         social_platform NOT NULL,
  objective        TEXT,
  target_audience  TEXT,
  hook             TEXT,
  body             TEXT NOT NULL,
  caption          TEXT,
  cta              TEXT,
  visual_direction TEXT,
  hashtags         TEXT[],
  language         TEXT NOT NULL DEFAULT 'ar' CHECK (language IN ('ar', 'en')),
  status           content_status NOT NULL DEFAULT 'draft',
  scheduled_at     TIMESTAMPTZ,
  published_at     TIMESTAMPTZ,
  created_by       UUID NOT NULL REFERENCES auth.users(id),
  approved_by      UUID REFERENCES auth.users(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- FINANCIAL TRANSACTIONS
-- =============================================================
CREATE TABLE financial_transactions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  type             TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  amount_egp       NUMERIC(12, 2) NOT NULL CHECK (amount_egp > 0),
  category         TEXT NOT NULL,
  description      TEXT NOT NULL,
  project_id       UUID REFERENCES projects(id) ON DELETE SET NULL,
  reference        TEXT,
  transaction_date DATE NOT NULL,
  recorded_by      UUID NOT NULL REFERENCES auth.users(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- KNOWLEDGE BASE
-- =============================================================
CREATE TABLE knowledge_documents (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  title            TEXT NOT NULL,
  content          TEXT NOT NULL,
  category         TEXT,
  tags             TEXT[],
  is_confidential  BOOLEAN NOT NULL DEFAULT false,
  created_by       UUID REFERENCES auth.users(id),
  deleted_at       TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- INTEGRATIONS
-- =============================================================
CREATE TYPE integration_status AS ENUM ('not_connected', 'connected', 'requires_auth', 'error', 'disabled');

CREATE TABLE integrations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  service_name     TEXT NOT NULL,
  display_name     TEXT NOT NULL,
  status           integration_status NOT NULL DEFAULT 'not_connected',
  -- credentials are AES-256-GCM encrypted at application layer before storage
  encrypted_credentials TEXT,
  metadata         JSONB DEFAULT '{}',
  last_tested_at   TIMESTAMPTZ,
  error_message    TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, service_name)
);

-- =============================================================
-- NOTIFICATIONS
-- =============================================================
CREATE TABLE notifications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type            TEXT NOT NULL,
  title           TEXT NOT NULL,
  body            TEXT NOT NULL,
  link            TEXT,
  is_read         BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- =============================================================
-- SYSTEM SETTINGS
-- =============================================================
CREATE TABLE system_settings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  key             TEXT NOT NULL,
  value           JSONB NOT NULL,
  updated_by      UUID REFERENCES auth.users(id),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, key)
);

-- =============================================================
-- INDEXES
-- =============================================================
CREATE INDEX idx_members_org    ON organization_members(organization_id);
CREATE INDEX idx_members_user   ON organization_members(user_id);
CREATE INDEX idx_leads_org      ON leads(organization_id);
CREATE INDEX idx_leads_status   ON leads(status);
CREATE INDEX idx_leads_phone    ON leads(phone_normalized) WHERE phone_normalized IS NOT NULL;
CREATE INDEX idx_leads_domain   ON leads(domain_normalized) WHERE domain_normalized IS NOT NULL;
CREATE INDEX idx_leads_deleted  ON leads(deleted_at) WHERE deleted_at IS NULL;
CREATE INDEX idx_tasks_org      ON tasks(organization_id);
CREATE INDEX idx_tasks_project  ON tasks(project_id);
CREATE INDEX idx_tasks_assigned ON tasks(assigned_to);
CREATE INDEX idx_approvals_org  ON approval_requests(organization_id);
CREATE INDEX idx_approvals_status ON approval_requests(status);
CREATE INDEX idx_audit_org      ON audit_logs(organization_id);
CREATE INDEX idx_audit_actor    ON audit_logs(actor_id);
CREATE INDEX idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX idx_executions_org ON agent_executions(organization_id);
CREATE INDEX idx_content_org    ON content_items(organization_id, status);
CREATE INDEX idx_finance_org    ON financial_transactions(organization_id, type);

-- =============================================================
-- ROW-LEVEL SECURITY (RLS)
-- =============================================================
ALTER TABLE organizations         ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles              ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members  ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers             ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts              ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects              ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_items         ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_requests     ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_decisions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs            ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications         ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_documents   ENABLE ROW LEVEL SECURITY;
ALTER TABLE agents                ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_executions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE integrations          ENABLE ROW LEVEL SECURITY;

-- Helper: get org id for current user
CREATE OR REPLACE FUNCTION get_user_org_id()
RETURNS UUID AS $$
  SELECT organization_id FROM organization_members
  WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Helper: get user role
CREATE OR REPLACE FUNCTION get_user_role(org_id UUID)
RETURNS member_role AS $$
  SELECT role FROM organization_members
  WHERE user_id = auth.uid() AND organization_id = org_id LIMIT 1;
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- RLS Policies: members see only their org's data
CREATE POLICY "members_see_org_leads" ON leads
  FOR ALL USING (organization_id = get_user_org_id());

CREATE POLICY "members_see_org_customers" ON customers
  FOR ALL USING (organization_id = get_user_org_id());

CREATE POLICY "members_see_org_projects" ON projects
  FOR ALL USING (organization_id = get_user_org_id());

CREATE POLICY "members_see_org_tasks" ON tasks
  FOR ALL USING (organization_id = get_user_org_id());

CREATE POLICY "members_see_org_content" ON content_items
  FOR ALL USING (organization_id = get_user_org_id());

CREATE POLICY "admin_see_finance" ON financial_transactions
  FOR ALL USING (
    organization_id = get_user_org_id()
    AND get_user_role(organization_id) IN ('owner', 'admin')
  );

CREATE POLICY "members_see_approvals" ON approval_requests
  FOR ALL USING (organization_id = get_user_org_id());

CREATE POLICY "members_see_own_notifications" ON notifications
  FOR ALL USING (user_id = auth.uid());

CREATE POLICY "members_see_agents" ON agents
  FOR SELECT USING (organization_id = get_user_org_id());

CREATE POLICY "admin_manage_agents" ON agents
  FOR ALL USING (
    organization_id = get_user_org_id()
    AND get_user_role(organization_id) IN ('owner', 'admin')
  );

-- Audit logs: read-only for members, insert allowed
CREATE POLICY "members_read_audit" ON audit_logs
  FOR SELECT USING (organization_id = get_user_org_id());

CREATE POLICY "system_insert_audit" ON audit_logs
  FOR INSERT WITH CHECK (organization_id = get_user_org_id());

-- =============================================================
-- AUTO-UPDATE updated_at
-- =============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_leads_updated       BEFORE UPDATE ON leads              FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_customers_updated   BEFORE UPDATE ON customers          FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_projects_updated    BEFORE UPDATE ON projects           FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_tasks_updated       BEFORE UPDATE ON tasks              FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_approvals_updated   BEFORE UPDATE ON approval_requests  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_content_updated     BEFORE UPDATE ON content_items      FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_finance_updated     BEFORE UPDATE ON financial_transactions FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_agents_updated      BEFORE UPDATE ON agents             FOR EACH ROW EXECUTE FUNCTION update_updated_at();
