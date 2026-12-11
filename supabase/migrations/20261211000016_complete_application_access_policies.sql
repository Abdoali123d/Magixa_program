-- MAGIXA AI — complete application table access policies.
-- Closes invitation disclosure and restores the authenticated team/profile
-- reads required by the app's organization resolver and team directory.
BEGIN;

-- Agent transcripts must actually have RLS enabled for migration 010's
-- own-run/admin visibility policy to take effect.
ALTER TABLE public.agent_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_messages ENABLE ROW LEVEL SECURITY;

-- The application reads membership rows to resolve the single organization.
-- Membership changes remain RPC/service-role only.
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON public.organization_members FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.organization_members TO authenticated;
DROP POLICY IF EXISTS members_read_org_memberships ON public.organization_members;
CREATE POLICY members_read_org_memberships
  ON public.organization_members FOR SELECT
  USING (organization_id = public.get_user_org_id());

-- Organization metadata is visible to its own members, never writable directly.
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON public.organizations FROM PUBLIC, anon, authenticated;
REVOKE UPDATE ON public.organizations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.organizations TO authenticated;
GRANT UPDATE (name, website, industry, timezone, default_lang) ON public.organizations TO authenticated;
DROP POLICY IF EXISTS members_read_own_organization ON public.organizations;
CREATE POLICY members_read_own_organization
  ON public.organizations FOR SELECT
  USING (id = public.get_user_org_id());
DROP POLICY IF EXISTS admins_update_own_organization ON public.organizations;
CREATE POLICY admins_update_own_organization
  ON public.organizations FOR UPDATE
  USING (
    id = public.get_user_org_id()
    AND public.get_user_role(id) IN ('owner', 'admin')
  )
  WITH CHECK (
    id = public.get_user_org_id()
    AND public.get_user_role(id) IN ('owner', 'admin')
  );

-- Team directory: a user may read their own profile and profiles of teammates.
-- Profile edits are restricted to the authenticated user's non-sensitive fields.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, DELETE ON public.profiles FROM PUBLIC, anon, authenticated;
REVOKE UPDATE ON public.profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, avatar_url, phone) ON public.profiles TO authenticated;
DROP POLICY IF EXISTS users_read_self_or_teammate_profiles ON public.profiles;
CREATE POLICY users_read_self_or_teammate_profiles
  ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.organization_members AS teammate
      WHERE teammate.user_id = profiles.id
        AND teammate.organization_id = public.get_user_org_id()
    )
  );
DROP POLICY IF EXISTS users_update_own_profile ON public.profiles;
CREATE POLICY users_update_own_profile
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- CRM relationship tables must be tenant-isolated just like their parent rows.
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contacts TO authenticated;
DROP POLICY IF EXISTS members_manage_org_contacts ON public.contacts;
CREATE POLICY members_manage_org_contacts
  ON public.contacts FOR ALL
  USING (organization_id = public.get_user_org_id())
  WITH CHECK (organization_id = public.get_user_org_id());

ALTER TABLE public.sales_opportunities ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sales_opportunities TO authenticated;
DROP POLICY IF EXISTS members_manage_org_opportunities ON public.sales_opportunities;
CREATE POLICY members_manage_org_opportunities
  ON public.sales_opportunities FOR ALL
  USING (organization_id = public.get_user_org_id())
  WITH CHECK (organization_id = public.get_user_org_id());

ALTER TABLE public.communication_records ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.communication_records TO authenticated;
DROP POLICY IF EXISTS members_manage_org_communications ON public.communication_records;
CREATE POLICY members_manage_org_communications
  ON public.communication_records FOR ALL
  USING (organization_id = public.get_user_org_id())
  WITH CHECK (organization_id = public.get_user_org_id());

-- Approval payloads may contain sensitive action parameters. Members see
-- only requests they initiated; owners/admins retain organization oversight.
DROP POLICY IF EXISTS members_see_approvals ON public.approval_requests;
DROP POLICY IF EXISTS members_read_org_approvals ON public.approval_requests;
DROP POLICY IF EXISTS members_create_org_approvals ON public.approval_requests;
DROP POLICY IF EXISTS admins_update_org_approvals ON public.approval_requests;
DROP POLICY IF EXISTS members_read_own_or_admin_approvals ON public.approval_requests;
CREATE POLICY members_read_own_or_admin_approvals
  ON public.approval_requests FOR SELECT
  USING (
    organization_id = public.get_user_org_id()
    AND (
      initiated_by = auth.uid()
      OR public.get_user_role(organization_id) IN ('owner', 'admin')
    )
  );
DROP POLICY IF EXISTS members_create_own_approvals ON public.approval_requests;
CREATE POLICY members_create_own_approvals
  ON public.approval_requests FOR INSERT
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND initiated_by = auth.uid()
  );

-- Audit records are oversight data: only owners/admins can read them, while
-- authenticated users may append records only under their own actor identity.
DROP POLICY IF EXISTS members_read_audit ON public.audit_logs;
DROP POLICY IF EXISTS admins_read_org_audit ON public.audit_logs;
CREATE POLICY admins_read_org_audit
  ON public.audit_logs FOR SELECT
  USING (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  );
DROP POLICY IF EXISTS system_insert_audit ON public.audit_logs;
DROP POLICY IF EXISTS users_insert_own_org_audit ON public.audit_logs;
DROP POLICY IF EXISTS members_insert_own_audit ON public.audit_logs;
CREATE POLICY members_insert_own_audit
  ON public.audit_logs FOR INSERT
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND actor_id = auth.uid()
  );

-- Approval transitions are RPC-only; clients may create a request but may not
-- delete it or mutate its status outside the atomic decision function.
REVOKE UPDATE, DELETE ON public.approval_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.approval_requests TO authenticated;

-- Notifications are created by trusted server-side workflows. Members may read
-- their own notifications and update only the is_read flag.
REVOKE INSERT, UPDATE, DELETE ON public.notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (is_read) ON public.notifications TO authenticated;

-- Decisions are read-only to clients. Requesters see their own decisions;
-- owners/admins retain organization-wide oversight.
ALTER TABLE public.approval_decisions ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON public.approval_decisions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.approval_decisions TO authenticated;
DROP POLICY IF EXISTS admins_read_org_approval_decisions ON public.approval_decisions;
DROP POLICY IF EXISTS members_read_org_approval_decisions ON public.approval_decisions;
DROP POLICY IF EXISTS admins_create_org_approval_decisions ON public.approval_decisions;
DROP POLICY IF EXISTS requesters_or_admins_read_approval_decisions ON public.approval_decisions;
CREATE POLICY requesters_or_admins_read_approval_decisions
  ON public.approval_decisions FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.approval_requests AS ar
      WHERE ar.id = approval_decisions.approval_request_id
        AND ar.organization_id = public.get_user_org_id()
        AND (
          ar.initiated_by = auth.uid()
          OR public.get_user_role(ar.organization_id) IN ('owner', 'admin')
        )
    )
  );

-- Integration records may contain encrypted provider credentials. Admin-only.
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;
REVOKE SELECT ON public.integrations FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, service_name, display_name, status, metadata, last_tested_at, error_message)
  ON public.integrations TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.integrations TO authenticated;
DROP POLICY IF EXISTS members_read_org_integrations ON public.integrations;
CREATE POLICY members_read_org_integrations
  ON public.integrations FOR SELECT
  USING (organization_id = public.get_user_org_id());
DROP POLICY IF EXISTS admins_manage_org_integrations ON public.integrations;
-- Team members may see connection status, but only admins may mutate records.
-- Column grants above deliberately exclude metadata and credential fields.
DROP POLICY IF EXISTS members_read_org_integration_status ON public.integrations;
CREATE POLICY members_read_org_integration_status
  ON public.integrations FOR SELECT
  USING (organization_id = public.get_user_org_id());

CREATE POLICY admins_manage_org_integrations
  ON public.integrations FOR ALL
  USING (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  )
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  );

-- Invitation tokens are private. Members must never be able to enumerate
-- invitations or read bearer tokens; only owners/admins may list invite metadata.
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.invitations FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, organization_id, email, role, invited_by, expires_at, accepted_at, created_at)
  ON public.invitations TO authenticated;
DROP POLICY IF EXISTS admins_read_org_invitations ON public.invitations;
CREATE POLICY admins_read_org_invitations
  ON public.invitations FOR SELECT
  USING (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  );

-- Requesters may see the outcome of their own approved actions; admins
-- retain organization-wide oversight.
DROP POLICY IF EXISTS approval_action_executions_admin_read
  ON public.approval_action_executions;
DROP POLICY IF EXISTS approval_action_executions_requester_or_admin_read
  ON public.approval_action_executions;
CREATE POLICY approval_action_executions_requester_or_admin_read
  ON public.approval_action_executions FOR SELECT
  USING (
    organization_id = public.get_user_org_id()
    AND EXISTS (
      SELECT 1
      FROM public.approval_requests AS ar
      WHERE ar.id = approval_action_executions.approval_request_id
        AND ar.organization_id = public.get_user_org_id()
        AND (
          ar.initiated_by = auth.uid()
          OR public.get_user_role(ar.organization_id) IN ('owner', 'admin')
        )
    )
  );

-- Settings can include operational secrets and are admin-only.
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.system_settings TO authenticated;
DROP POLICY IF EXISTS admins_manage_org_system_settings ON public.system_settings;
CREATE POLICY admins_manage_org_system_settings
  ON public.system_settings FOR ALL
  USING (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  )
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  );

-- Credential-bearing integration metadata is never exposed to authenticated clients.
-- The UI receives only non-secret connection status fields through an admin-gated API.
REVOKE SELECT ON public.integrations FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, service_name, display_name, status, last_tested_at)
  ON public.integrations TO authenticated;
DROP POLICY IF EXISTS members_read_org_integrations ON public.integrations;
DROP POLICY IF EXISTS admins_manage_org_integrations ON public.integrations;
CREATE POLICY admins_manage_org_integrations
  ON public.integrations FOR ALL
  USING (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  )
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  );

-- A private completion marker lets the first-run setup script distinguish a
-- fully adopted schema from a baseline or partially migrated database.
-- Only the server-side service role may inspect this marker.
CREATE TABLE IF NOT EXISTS public.magixa_schema_version (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);
ALTER TABLE public.magixa_schema_version ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.magixa_schema_version FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.magixa_schema_version TO service_role;
INSERT INTO public.magixa_schema_version (version)
VALUES ('20261211000016')
ON CONFLICT (version) DO NOTHING;

COMMIT;
