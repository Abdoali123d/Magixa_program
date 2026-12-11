-- MAGIXA AI — Security hardening migration
-- Apply only after 001_initial_schema.sql, after backup, and test on a non-production project first.
BEGIN;

-- Harden SECURITY DEFINER helpers against search_path shadowing.
CREATE OR REPLACE FUNCTION public.get_user_org_id()
RETURNS UUID
LANGUAGE SQL
SECURITY DEFINER
STABLE
SET search_path = pg_catalog, public
AS $$
  SELECT om.organization_id
  FROM public.organization_members AS om
  WHERE om.user_id = auth.uid()
  ORDER BY om.joined_at ASC, om.id ASC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_user_role(org_id UUID)
RETURNS public.member_role
LANGUAGE SQL
SECURITY DEFINER
STABLE
SET search_path = pg_catalog, public
AS $$
  SELECT om.role
  FROM public.organization_members AS om
  WHERE om.user_id = auth.uid()
    AND om.organization_id = org_id
  LIMIT 1;
$$;

-- The organization helpers must remain callable by authenticated sessions
-- because RLS policies use them, but they must never be exposed to anon/PUBLIC.
-- Their SECURITY DEFINER bodies derive identity exclusively from auth.uid().
REVOKE ALL ON FUNCTION public.get_user_org_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_org_id() TO authenticated;
REVOKE ALL ON FUNCTION public.get_user_role(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_role(UUID) TO authenticated;

-- Trigger helper is not a client RPC; pin its path to prevent object shadowing.
ALTER FUNCTION public.update_updated_at() SET search_path = pg_catalog, public;

-- Ensure RLS is active on every application table.
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Organizations: members read their organization; only admins/owners update it.
DROP POLICY IF EXISTS "members_read_own_organization" ON public.organizations;
CREATE POLICY "members_read_own_organization"
  ON public.organizations FOR SELECT
  USING (id = public.get_user_org_id());

DROP POLICY IF EXISTS "admins_update_own_organization" ON public.organizations;
CREATE POLICY "admins_update_own_organization"
  ON public.organizations FOR UPDATE
  USING (id = public.get_user_org_id() AND public.get_user_role(id) IN ('owner', 'admin'))
  WITH CHECK (id = public.get_user_org_id() AND public.get_user_role(id) IN ('owner', 'admin'));

-- Profiles: a user can read their own profile and profiles of teammates in their org.
DROP POLICY IF EXISTS "members_read_org_profiles" ON public.profiles;
CREATE POLICY "members_read_org_profiles"
  ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR id IN (
      SELECT om.user_id FROM public.organization_members AS om
      WHERE om.organization_id = public.get_user_org_id()
    )
  );

DROP POLICY IF EXISTS "users_insert_own_profile" ON public.profiles;
CREATE POLICY "users_insert_own_profile"
  ON public.profiles FOR INSERT
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "users_update_own_profile" ON public.profiles;
CREATE POLICY "users_update_own_profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Membership reads are organization-scoped. Membership writes remain privileged/admin-only.
DROP POLICY IF EXISTS "members_read_org_memberships" ON public.organization_members;
CREATE POLICY "members_read_org_memberships"
  ON public.organization_members FOR SELECT
  USING (organization_id = public.get_user_org_id());

-- Invitation tokens are sensitive: only organization owners/admins can read or manage them.
DROP POLICY IF EXISTS "admins_read_org_invitations" ON public.invitations;
DROP POLICY IF EXISTS "admins_create_org_invitations" ON public.invitations;
DROP POLICY IF EXISTS "admins_update_org_invitations" ON public.invitations;
DROP POLICY IF EXISTS "admins_delete_org_invitations" ON public.invitations;
CREATE POLICY "admins_read_org_invitations"
  ON public.invitations FOR SELECT
  USING (organization_id = public.get_user_org_id() AND public.get_user_role(organization_id) IN ('owner', 'admin'));
CREATE POLICY "admins_create_org_invitations"
  ON public.invitations FOR INSERT
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
    AND invited_by = auth.uid()
  );
CREATE POLICY "admins_update_org_invitations"
  ON public.invitations FOR UPDATE
  USING (organization_id = public.get_user_org_id() AND public.get_user_role(organization_id) IN ('owner', 'admin'))
  WITH CHECK (organization_id = public.get_user_org_id() AND public.get_user_role(organization_id) IN ('owner', 'admin'));
CREATE POLICY "admins_delete_org_invitations"
  ON public.invitations FOR DELETE
  USING (organization_id = public.get_user_org_id() AND public.get_user_role(organization_id) IN ('owner', 'admin'));

-- Audit entries must be attributed to the authenticated actor.
DROP POLICY IF EXISTS "system_insert_audit" ON public.audit_logs;
CREATE POLICY "users_insert_own_org_audit"
  ON public.audit_logs FOR INSERT
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND actor_id = auth.uid()
  );

-- Contacts and sales records are limited to the caller's organization.
DROP POLICY IF EXISTS "members_manage_org_contacts" ON public.contacts;
CREATE POLICY "members_manage_org_contacts"
  ON public.contacts FOR ALL
  USING (organization_id = public.get_user_org_id())
  WITH CHECK (organization_id = public.get_user_org_id());

DROP POLICY IF EXISTS "members_manage_org_opportunities" ON public.sales_opportunities;
CREATE POLICY "members_manage_org_opportunities"
  ON public.sales_opportunities FOR ALL
  USING (organization_id = public.get_user_org_id())
  WITH CHECK (organization_id = public.get_user_org_id());

DROP POLICY IF EXISTS "members_manage_org_communications" ON public.communication_records;
CREATE POLICY "members_manage_org_communications"
  ON public.communication_records FOR ALL
  USING (organization_id = public.get_user_org_id())
  WITH CHECK (organization_id = public.get_user_org_id());

-- Requests: members can read/create; only owners/admins can change request status.
DROP POLICY IF EXISTS "members_see_approvals" ON public.approval_requests;
DROP POLICY IF EXISTS "members_read_org_approvals" ON public.approval_requests;
DROP POLICY IF EXISTS "members_create_org_approvals" ON public.approval_requests;
DROP POLICY IF EXISTS "admins_update_org_approvals" ON public.approval_requests;
CREATE POLICY "members_read_org_approvals"
  ON public.approval_requests FOR SELECT
  USING (organization_id = public.get_user_org_id());
CREATE POLICY "members_create_org_approvals"
  ON public.approval_requests FOR INSERT
  WITH CHECK (organization_id = public.get_user_org_id() AND initiated_by = auth.uid());
CREATE POLICY "admins_update_org_approvals"
  ON public.approval_requests FOR UPDATE
  USING (organization_id = public.get_user_org_id() AND public.get_user_role(organization_id) IN ('owner', 'admin'))
  WITH CHECK (organization_id = public.get_user_org_id() AND public.get_user_role(organization_id) IN ('owner', 'admin'));

-- Decisions are readable within the org, but only owners/admins can insert them.
DROP POLICY IF EXISTS "members_read_org_approval_decisions" ON public.approval_decisions;
CREATE POLICY "members_read_org_approval_decisions"
  ON public.approval_decisions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.approval_requests AS ar
      WHERE ar.id = approval_request_id
        AND ar.organization_id = public.get_user_org_id()
    )
  );
DROP POLICY IF EXISTS "admins_create_org_approval_decisions" ON public.approval_decisions;
CREATE POLICY "admins_create_org_approval_decisions"
  ON public.approval_decisions FOR INSERT
  WITH CHECK (
    decided_by = auth.uid()
    AND public.get_user_role(public.get_user_org_id()) IN ('owner', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.approval_requests AS ar
      WHERE ar.id = approval_request_id
        AND ar.organization_id = public.get_user_org_id()
    )
  );

-- Public knowledge docs are team-managed; confidential docs are admin-only.
DROP POLICY IF EXISTS "members_manage_public_knowledge" ON public.knowledge_documents;
CREATE POLICY "members_manage_public_knowledge"
  ON public.knowledge_documents FOR ALL
  USING (organization_id = public.get_user_org_id() AND is_confidential = false)
  WITH CHECK (organization_id = public.get_user_org_id() AND is_confidential = false);
DROP POLICY IF EXISTS "admins_manage_all_knowledge" ON public.knowledge_documents;
CREATE POLICY "admins_manage_all_knowledge"
  ON public.knowledge_documents FOR ALL
  USING (organization_id = public.get_user_org_id() AND public.get_user_role(organization_id) IN ('owner', 'admin'))
  WITH CHECK (organization_id = public.get_user_org_id() AND public.get_user_role(organization_id) IN ('owner', 'admin'));

-- Agent execution and message isolation.
DROP POLICY IF EXISTS "members_read_org_agent_executions" ON public.agent_executions;
CREATE POLICY "members_read_org_agent_executions"
  ON public.agent_executions FOR SELECT
  USING (organization_id = public.get_user_org_id());

DROP POLICY IF EXISTS "members_create_own_agent_executions" ON public.agent_executions;
CREATE POLICY "members_create_own_agent_executions"
  ON public.agent_executions FOR INSERT
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND initiated_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.agents AS a
      WHERE a.id = agent_id AND a.organization_id = public.get_user_org_id()
    )
  );

DROP POLICY IF EXISTS "owners_update_org_agent_executions" ON public.agent_executions;
CREATE POLICY "owners_update_org_agent_executions"
  ON public.agent_executions FOR UPDATE
  USING (
    organization_id = public.get_user_org_id()
    AND (initiated_by = auth.uid() OR public.get_user_role(organization_id) IN ('owner', 'admin'))
    AND EXISTS (
      SELECT 1 FROM public.agents AS a
      WHERE a.id = agent_id AND a.organization_id = public.get_user_org_id()
    )
  )
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND (initiated_by = auth.uid() OR public.get_user_role(organization_id) IN ('owner', 'admin'))
    AND EXISTS (
      SELECT 1 FROM public.agents AS a
      WHERE a.id = agent_id AND a.organization_id = public.get_user_org_id()
    )
  );

-- Chat transcripts may be read by organization members, but clients cannot forge
-- assistant/system/tool messages or inject tool results. Trusted server-side code
-- must write messages through a privileged, validated path if persistence is added.
DROP POLICY IF EXISTS "members_manage_org_agent_messages" ON public.agent_messages;
DROP POLICY IF EXISTS "members_read_org_agent_messages" ON public.agent_messages;
CREATE POLICY "members_read_org_agent_messages"
  ON public.agent_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.agent_executions AS ae
      WHERE ae.id = execution_id
        AND ae.organization_id = public.get_user_org_id()
    )
  );

-- Notifications are private to the authenticated user AND the resolved organization.
-- Replace the legacy user_id-only FOR ALL policy: it did not enforce tenant scope.
DROP POLICY IF EXISTS "members_see_own_notifications" ON public.notifications;
DROP POLICY IF EXISTS "members_read_own_org_notifications" ON public.notifications;
DROP POLICY IF EXISTS "members_update_own_org_notifications" ON public.notifications;
CREATE POLICY "members_read_own_org_notifications"
  ON public.notifications FOR SELECT
  USING (
    user_id = auth.uid()
    AND organization_id = public.get_user_org_id()
  );
CREATE POLICY "members_update_own_org_notifications"
  ON public.notifications FOR UPDATE
  USING (
    user_id = auth.uid()
    AND organization_id = public.get_user_org_id()
  )
  WITH CHECK (
    user_id = auth.uid()
    AND organization_id = public.get_user_org_id()
  );

-- Integration credentials and system settings are admin-only.
DROP POLICY IF EXISTS "admins_manage_org_integrations" ON public.integrations;
CREATE POLICY "admins_manage_org_integrations"
  ON public.integrations FOR ALL
  USING (organization_id = public.get_user_org_id() AND public.get_user_role(organization_id) IN ('owner', 'admin'))
  WITH CHECK (organization_id = public.get_user_org_id() AND public.get_user_role(organization_id) IN ('owner', 'admin'));

DROP POLICY IF EXISTS "admins_manage_org_system_settings" ON public.system_settings;
CREATE POLICY "admins_manage_org_system_settings"
  ON public.system_settings FOR ALL
  USING (organization_id = public.get_user_org_id() AND public.get_user_role(organization_id) IN ('owner', 'admin'))
  WITH CHECK (organization_id = public.get_user_org_id() AND public.get_user_role(organization_id) IN ('owner', 'admin'));

-- An atomic transition avoids recording two concurrent approval decisions.
CREATE OR REPLACE FUNCTION public.decide_approval_request(
  p_approval_request_id UUID,
  p_decision TEXT,
  p_notes TEXT,
  p_expected_parameters_hash TEXT
)
RETURNS TABLE(decision_id UUID, status public.approval_status)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  v_org_id UUID;
  v_role public.member_role;
  v_new_status public.approval_status;
  v_decision_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'unauthorized' USING ERRCODE = '28000';
  END IF;
  IF p_decision NOT IN ('approved', 'rejected', 'changes_requested') THEN
    RAISE EXCEPTION 'invalid_decision' USING ERRCODE = '22023';
  END IF;

  v_org_id := public.get_user_org_id();
  SELECT om.role INTO v_role
  FROM public.organization_members AS om
  WHERE om.organization_id = v_org_id AND om.user_id = auth.uid()
  LIMIT 1;

  IF v_role IS NULL OR v_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;

  v_new_status := CASE p_decision
    WHEN 'approved' THEN 'approved'::public.approval_status
    WHEN 'rejected' THEN 'rejected'::public.approval_status
    ELSE 'changes_requested'::public.approval_status
  END;

  UPDATE public.approval_requests AS ar
  SET status = v_new_status
  WHERE ar.id = p_approval_request_id
    AND ar.organization_id = v_org_id
    AND ar.status = 'pending'
    AND (ar.expires_at IS NULL OR ar.expires_at > pg_catalog.now())
    AND ar.parameters_hash = p_expected_parameters_hash;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'approval_not_pending_expired_or_changed' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.approval_decisions (approval_request_id, decided_by, decision, notes)
  VALUES (p_approval_request_id, auth.uid(), p_decision, p_notes)
  RETURNING id INTO v_decision_id;

  RETURN QUERY SELECT v_decision_id, v_new_status;
END;
$$;

REVOKE ALL ON FUNCTION public.decide_approval_request(UUID, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.decide_approval_request(UUID, TEXT, TEXT, TEXT) TO authenticated;

-- Support indexes for org-scoped lookups.
CREATE INDEX IF NOT EXISTS idx_agent_messages_execution ON public.agent_messages(execution_id);
CREATE INDEX IF NOT EXISTS idx_approval_decisions_request ON public.approval_decisions(approval_request_id);
CREATE INDEX IF NOT EXISTS idx_invitations_org_created ON public.invitations(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_opportunities_org_created ON public.sales_opportunities(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_communications_org_date ON public.communication_records(organization_id, communicated_at DESC);
CREATE INDEX IF NOT EXISTS idx_system_settings_org_key ON public.system_settings(organization_id, key);

-- Read-only security posture function for the authenticated QA screen.
CREATE OR REPLACE FUNCTION public.get_security_health()
RETURNS TABLE(table_name TEXT, rls_enabled BOOLEAN, policy_count INTEGER)
LANGUAGE SQL
SECURITY DEFINER
STABLE
SET search_path = pg_catalog, public
AS $$
  SELECT
    expected.table_name::TEXT,
    COALESCE(c.relrowsecurity, false) AS rls_enabled,
    COUNT(p.polname)::INTEGER AS policy_count
  FROM (VALUES
    ('organizations'), ('profiles'), ('organization_members'), ('invitations'),
    ('agents'), ('agent_executions'), ('agent_messages'), ('approval_requests'),
    ('approval_decisions'), ('audit_logs'), ('leads'), ('customers'), ('contacts'),
    ('sales_opportunities'), ('communication_records'), ('projects'), ('tasks'),
    ('content_items'), ('financial_transactions'), ('knowledge_documents'),
    ('integrations'), ('notifications'), ('system_settings')
  ) AS expected(table_name)
  LEFT JOIN pg_class AS c
    ON c.relname = expected.table_name
   AND c.relnamespace = 'public'::REGnamespace
  LEFT JOIN pg_policy AS p ON p.polrelid = c.oid
  GROUP BY expected.table_name, c.relrowsecurity
  ORDER BY expected.table_name;
$$;

REVOKE ALL ON FUNCTION public.get_security_health() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_security_health() TO authenticated;

COMMIT;
