-- MAGIXA AI — Production security hardening
-- Adds complete organization-scoped RLS coverage for tables that were
-- previously unprotected or had RLS enabled without policies.
-- Apply once after 001_initial_schema.sql.

BEGIN;

CREATE OR REPLACE FUNCTION public.is_org_member(target_org_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = target_org_id
      AND om.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_admin(target_org_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = target_org_id
      AND om.user_id = auth.uid()
      AND om.role IN ('owner', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.are_users_in_same_org(target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members mine
    JOIN public.organization_members theirs
      ON theirs.organization_id = mine.organization_id
    WHERE mine.user_id = auth.uid()
      AND theirs.user_id = target_user_id
  );
$$;

REVOKE ALL ON FUNCTION public.is_org_member(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_org_admin(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.are_users_in_same_org(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_org_member(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_org_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.are_users_in_same_org(UUID) TO authenticated;

-- Tables that were missing RLS entirely.
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_records ENABLE ROW LEVEL SECURITY;

-- Organizations and user profiles.
DROP POLICY IF EXISTS organizations_member_read ON public.organizations;
CREATE POLICY organizations_member_read ON public.organizations
  FOR SELECT TO authenticated
  USING (public.is_org_member(id));

DROP POLICY IF EXISTS organizations_admin_update ON public.organizations;
CREATE POLICY organizations_admin_update ON public.organizations
  FOR UPDATE TO authenticated
  USING (public.is_org_admin(id))
  WITH CHECK (public.is_org_admin(id));

DROP POLICY IF EXISTS profiles_org_read ON public.profiles;
CREATE POLICY profiles_org_read ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.are_users_in_same_org(id));

DROP POLICY IF EXISTS profiles_self_update ON public.profiles;
CREATE POLICY profiles_self_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Membership is visible inside the organization; only admins can manage it.
DROP POLICY IF EXISTS organization_members_org_read ON public.organization_members;
CREATE POLICY organization_members_org_read ON public.organization_members
  FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS organization_members_admin_manage ON public.organization_members;
CREATE POLICY organization_members_admin_manage ON public.organization_members
  FOR ALL TO authenticated
  USING (public.is_org_admin(organization_id))
  WITH CHECK (public.is_org_admin(organization_id));

DROP POLICY IF EXISTS invitations_admin_manage ON public.invitations;
CREATE POLICY invitations_admin_manage ON public.invitations
  FOR ALL TO authenticated
  USING (public.is_org_admin(organization_id))
  WITH CHECK (public.is_org_admin(organization_id));

-- CRM and customer communication data.
DROP POLICY IF EXISTS contacts_org_access ON public.contacts;
CREATE POLICY contacts_org_access ON public.contacts
  FOR ALL TO authenticated
  USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

DROP POLICY IF EXISTS opportunities_org_access ON public.sales_opportunities;
CREATE POLICY opportunities_org_access ON public.sales_opportunities
  FOR ALL TO authenticated
  USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

DROP POLICY IF EXISTS communication_records_org_access ON public.communication_records;
CREATE POLICY communication_records_org_access ON public.communication_records
  FOR ALL TO authenticated
  USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));

-- Knowledge documents: confidential records are admin-only.
DROP POLICY IF EXISTS knowledge_member_read ON public.knowledge_documents;
CREATE POLICY knowledge_member_read ON public.knowledge_documents
  FOR SELECT TO authenticated
  USING (
    public.is_org_member(organization_id)
    AND (is_confidential = false OR public.is_org_admin(organization_id))
  );

DROP POLICY IF EXISTS knowledge_member_insert ON public.knowledge_documents;
CREATE POLICY knowledge_member_insert ON public.knowledge_documents
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_org_member(organization_id)
    AND created_by = auth.uid()
    AND (is_confidential = false OR public.is_org_admin(organization_id))
  );

DROP POLICY IF EXISTS knowledge_owner_update ON public.knowledge_documents;
CREATE POLICY knowledge_owner_update ON public.knowledge_documents
  FOR UPDATE TO authenticated
  USING (
    public.is_org_member(organization_id)
    AND (created_by = auth.uid() OR public.is_org_admin(organization_id))
  )
  WITH CHECK (
    public.is_org_member(organization_id)
    AND (created_by = auth.uid() OR public.is_org_admin(organization_id))
    AND (is_confidential = false OR public.is_org_admin(organization_id))
  );

DROP POLICY IF EXISTS knowledge_admin_delete ON public.knowledge_documents;
CREATE POLICY knowledge_admin_delete ON public.knowledge_documents
  FOR DELETE TO authenticated
  USING (public.is_org_admin(organization_id));

-- Agent execution history is organization-scoped. Users can create their
-- own runs; only the initiator or an admin can update a run.
DROP POLICY IF EXISTS agent_executions_member_read ON public.agent_executions;
CREATE POLICY agent_executions_member_read ON public.agent_executions
  FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS agent_executions_self_insert ON public.agent_executions;
CREATE POLICY agent_executions_self_insert ON public.agent_executions
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_org_member(organization_id)
    AND initiated_by = auth.uid()
  );

DROP POLICY IF EXISTS agent_executions_owner_update ON public.agent_executions;
CREATE POLICY agent_executions_owner_update ON public.agent_executions
  FOR UPDATE TO authenticated
  USING (
    public.is_org_member(organization_id)
    AND (initiated_by = auth.uid() OR public.is_org_admin(organization_id))
  )
  WITH CHECK (
    public.is_org_member(organization_id)
    AND (initiated_by = auth.uid() OR public.is_org_admin(organization_id))
  );

DROP POLICY IF EXISTS agent_messages_execution_read ON public.agent_messages;
CREATE POLICY agent_messages_execution_read ON public.agent_messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.agent_executions e
      WHERE e.id = execution_id
        AND public.is_org_member(e.organization_id)
    )
  );

DROP POLICY IF EXISTS agent_messages_execution_insert ON public.agent_messages;
CREATE POLICY agent_messages_execution_insert ON public.agent_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.agent_executions e
      WHERE e.id = execution_id
        AND e.initiated_by = auth.uid()
        AND e.status = 'running'
        AND public.is_org_member(e.organization_id)
    )
  );

-- Approval requests may be submitted by members, but only admins decide
-- them. Decisions are immutable to regular users.
DROP POLICY IF EXISTS members_see_approvals ON public.approval_requests;
DROP POLICY IF EXISTS approvals_member_read ON public.approval_requests;
CREATE POLICY approvals_member_read ON public.approval_requests
  FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS approvals_member_insert ON public.approval_requests;
CREATE POLICY approvals_member_insert ON public.approval_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_org_member(organization_id)
    AND initiated_by = auth.uid()
  );

DROP POLICY IF EXISTS approvals_admin_update ON public.approval_requests;
CREATE POLICY approvals_admin_update ON public.approval_requests
  FOR UPDATE TO authenticated
  USING (public.is_org_admin(organization_id))
  WITH CHECK (public.is_org_admin(organization_id));

DROP POLICY IF EXISTS approval_decisions_member_read ON public.approval_decisions;
CREATE POLICY approval_decisions_member_read ON public.approval_decisions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.approval_requests ar
      WHERE ar.id = approval_request_id
        AND public.is_org_member(ar.organization_id)
    )
  );

DROP POLICY IF EXISTS approval_decisions_admin_insert ON public.approval_decisions;
CREATE POLICY approval_decisions_admin_insert ON public.approval_decisions
  FOR INSERT TO authenticated
  WITH CHECK (
    decided_by = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.approval_requests ar
      WHERE ar.id = approval_request_id
        AND public.is_org_admin(ar.organization_id)
    )
  );

-- Integrations and system settings are restricted to organization admins
-- for writes; ordinary members can only see connection status.
DROP POLICY IF EXISTS integrations_member_read ON public.integrations;
CREATE POLICY integrations_member_read ON public.integrations
  FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id));

DROP POLICY IF EXISTS integrations_admin_manage ON public.integrations;
CREATE POLICY integrations_admin_manage ON public.integrations
  FOR ALL TO authenticated
  USING (public.is_org_admin(organization_id))
  WITH CHECK (public.is_org_admin(organization_id));

DROP POLICY IF EXISTS system_settings_admin_manage ON public.system_settings;
CREATE POLICY system_settings_admin_manage ON public.system_settings
  FOR ALL TO authenticated
  USING (public.is_org_admin(organization_id))
  WITH CHECK (public.is_org_admin(organization_id));

-- Notifications belong to the signed-in user and their organization.
DROP POLICY IF EXISTS members_see_own_notifications ON public.notifications;
CREATE POLICY notifications_owner_access ON public.notifications
  FOR ALL TO authenticated
  USING (
    user_id = auth.uid()
    AND public.is_org_member(organization_id)
  )
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_org_member(organization_id)
  );

-- Audit events may be inserted only as the current actor (or as a system
-- event with a null actor); clients cannot forge another member's identity.
DROP POLICY IF EXISTS system_insert_audit ON public.audit_logs;
CREATE POLICY audit_insert_self ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_org_member(organization_id)
    AND (actor_id IS NULL OR actor_id = auth.uid())
  );

CREATE INDEX IF NOT EXISTS idx_opportunities_org_status
  ON public.sales_opportunities(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_communications_org_date
  ON public.communication_records(organization_id, communicated_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_messages_execution_date
  ON public.agent_messages(execution_id, created_at);

COMMIT;
