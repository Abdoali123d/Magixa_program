-- This file runs only against the disposable PostgreSQL service created by
-- scripts/test-migrations.sh. It does not contain production identifiers.
\set ON_ERROR_STOP on

-- Security-definer functions must pin their search_path and never be callable
-- by the unauthenticated anon role. Trigger-only functions may be uncallable
-- by authenticated as well; application RPCs enforce their own authorization.
DO $security$
DECLARE
  v_function RECORD;
BEGIN
  FOR v_function IN
    SELECT p.oid, p.proname, p.proconfig
    FROM pg_catalog.pg_proc AS p
    JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_catalog.unnest(v_function.proconfig) AS setting
      WHERE setting LIKE 'search_path=%'
    ) THEN
      RAISE EXCEPTION 'security_definer_missing_search_path: %', v_function.proname;
    END IF;

    IF pg_catalog.has_function_privilege('anon', v_function.oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'security_definer_anon_execute_granted: %', v_function.proname;
    END IF;
  END LOOP;
END
$security$;


INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-4000-8000-000000000001', 'owner-a@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'member-a@example.test'),
  ('00000000-0000-4000-8000-000000000003', 'owner-b@example.test'),
  ('00000000-0000-4000-8000-000000000004', 'invite@example.test');

INSERT INTO public.organizations (id, name, slug)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'Org A', 'org-a'),
  ('10000000-0000-4000-8000-000000000002', 'Org B', 'org-b');

INSERT INTO public.profiles (id, full_name) VALUES
  ('00000000-0000-4000-8000-000000000001', 'Owner A'),
  ('00000000-0000-4000-8000-000000000002', 'Member A'),
  ('00000000-0000-4000-8000-000000000003', 'Owner B'),
  ('00000000-0000-4000-8000-000000000004', 'Invited A');

INSERT INTO public.organization_members (organization_id, user_id, role)
VALUES
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'owner'),
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'member'),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'owner');

INSERT INTO public.agents (
  id, organization_id, name, slug, system_prompt, permission_level
)
VALUES
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Agent A', 'agent-a', 'private prompt A', 'member'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'Agent B', 'agent-b', 'private prompt B', 'member');

INSERT INTO public.agent_executions (
  id, organization_id, agent_id, initiated_by, input
)
VALUES
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '{"task":"owner task"}'),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', '{"task":"member task"}');

INSERT INTO public.agent_messages (execution_id, role, content)
VALUES
  ('30000000-0000-4000-8000-000000000001', 'user', 'owner private message'),
  ('30000000-0000-4000-8000-000000000002', 'user', 'member private message');

INSERT INTO public.leads (organization_id, business_name, status, created_by)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'Org A lead', 'CONTACTED', '00000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000002', 'Org B secret lead', 'CONTACTED', '00000000-0000-4000-8000-000000000003');

INSERT INTO public.contacts (organization_id, lead_id, full_name)
VALUES
  ('10000000-0000-4000-8000-000000000001', (SELECT id FROM public.leads WHERE business_name = 'Org A lead'), 'Org A contact'),
  ('10000000-0000-4000-8000-000000000002', (SELECT id FROM public.leads WHERE business_name = 'Org B secret lead'), 'Org B contact');

INSERT INTO public.sales_opportunities (organization_id, lead_id, title)
VALUES
  ('10000000-0000-4000-8000-000000000001', (SELECT id FROM public.leads WHERE business_name = 'Org A lead'), 'Org A opportunity'),
  ('10000000-0000-4000-8000-000000000002', (SELECT id FROM public.leads WHERE business_name = 'Org B secret lead'), 'Org B opportunity');

INSERT INTO public.communication_records (
  organization_id, lead_id, channel, direction, summary, recorded_by
)
VALUES
  ('10000000-0000-4000-8000-000000000001', (SELECT id FROM public.leads WHERE business_name = 'Org A lead'), 'email', 'outbound', 'Org A communication', '00000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000002', (SELECT id FROM public.leads WHERE business_name = 'Org B secret lead'), 'email', 'outbound', 'Org B communication', '00000000-0000-4000-8000-000000000003');

INSERT INTO public.integrations (
  organization_id, service_name, display_name, encrypted_credentials
)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'crm-a', 'Org A CRM', 'encrypted-secret-a'),
  ('10000000-0000-4000-8000-000000000002', 'crm-b', 'Org B CRM', 'encrypted-secret-b');

INSERT INTO public.financial_transactions (
  organization_id, type, amount_egp, category, description, transaction_date, recorded_by
)
VALUES (
  '10000000-0000-4000-8000-000000000001',
  'income', 100, 'smoke-test', 'owner-only finance row',
  DATE '2026-12-11', '00000000-0000-4000-8000-000000000001'
);

-- Invitation creation must return a raw one-time token while storing only its hash.


INSERT INTO public.system_settings (organization_id, key, value, updated_by)
VALUES (
  '10000000-0000-4000-8000-000000000001',
  'smoke-test',
  '{"enabled":true}',
  '00000000-0000-4000-8000-000000000001'
);

INSERT INTO public.knowledge_documents (
  organization_id, title, content, is_confidential, created_by
)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'Shared knowledge', 'Visible to organization members.', false, '00000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000001', 'Confidential knowledge', 'Visible only to organization admins.', true, '00000000-0000-4000-8000-000000000001');

INSERT INTO public.approval_requests (
  organization_id, initiated_by, action_type, action_description,
  parameters, parameters_hash, risk_level, reason, expected_outcome
)
VALUES
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'review', 'Owner approval request', '{}', 'owner-hash', 'low', 'Owner test request.', 'Owner test outcome.'),
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'review', 'Member approval request', '{}', 'member-hash', 'low', 'Member test request.', 'Member test outcome.'),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'review', 'Other organization approval request', '{}', 'other-hash', 'low', 'Other org test request.', 'Other org test outcome.');

INSERT INTO public.audit_logs (
  organization_id, actor_id, action, resource_type
)
VALUES
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'owner.audit', 'smoke_test'),
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'member.audit', 'smoke_test'),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'other.audit', 'smoke_test');

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000001',
  false
);
SET ROLE authenticated;
SELECT invitation_token AS smoke_invitation_token
FROM public.create_team_invitation('invite@example.test', 'member')
\gset
RESET ROLE;

-- Member must see only own/org-scoped operational records, never finance,
-- invitations, system settings, agent prompts, or another member's transcript.
SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000002',
  false
);
SET ROLE authenticated;
DO $block$
DECLARE
  v_count INTEGER;
BEGIN
  SELECT count(*) INTO v_count FROM public.leads;
  IF v_count <> 1 THEN RAISE EXCEPTION 'member_tenant_isolation_failed: leads=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.agent_executions;
  IF v_count <> 1 THEN RAISE EXCEPTION 'member_execution_privacy_failed: executions=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.agent_messages;
  IF v_count <> 1 THEN RAISE EXCEPTION 'member_transcript_privacy_failed: messages=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.financial_transactions;
  IF v_count <> 0 THEN RAISE EXCEPTION 'member_finance_access_failed: rows=%', v_count; END IF;

  SELECT count(id) INTO v_count FROM public.invitations;
  IF v_count <> 0 THEN RAISE EXCEPTION 'member_invitation_access_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.system_settings;
  IF v_count <> 0 THEN RAISE EXCEPTION 'member_system_settings_access_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.approval_requests;
  IF v_count <> 1 THEN RAISE EXCEPTION 'member_approval_own_only_visibility_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.audit_logs;
  IF v_count <> 0 THEN RAISE EXCEPTION 'member_audit_log_visibility_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.system_settings;
  IF v_count <> 0 THEN RAISE EXCEPTION 'member_settings_access_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.knowledge_documents;
  IF v_count <> 1 THEN RAISE EXCEPTION 'member_knowledge_visibility_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.organization_members;
  IF v_count <> 2 THEN RAISE EXCEPTION 'member_directory_membership_visibility_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.organizations;
  IF v_count <> 1 THEN RAISE EXCEPTION 'member_organization_visibility_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.profiles;
  IF v_count <> 2 THEN RAISE EXCEPTION 'member_team_profile_visibility_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.contacts;
  IF v_count <> 1 THEN RAISE EXCEPTION 'member_contact_tenant_isolation_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.sales_opportunities;
  IF v_count <> 1 THEN RAISE EXCEPTION 'member_opportunity_tenant_isolation_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.communication_records;
  IF v_count <> 1 THEN RAISE EXCEPTION 'member_communication_tenant_isolation_failed: rows=%', v_count; END IF;

  SELECT count(id) INTO v_count FROM public.integrations;
  IF v_count <> 1 THEN RAISE EXCEPTION 'member_integration_status_visibility_failed: rows=%', v_count; END IF;

  BEGIN
    PERFORM encrypted_credentials FROM public.integrations;
    RAISE EXCEPTION 'authenticated_member_read_integration_credentials';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.knowledge_documents
    SET is_confidential = true
    WHERE title = 'Shared knowledge';
    RAISE EXCEPTION 'member_promoted_shared_document_to_confidential';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  SELECT count(*) INTO v_count FROM public.agents;
  IF v_count <> 0 THEN RAISE EXCEPTION 'member_agent_prompt_access_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.automation_runs;
  IF v_count <> 0 THEN RAISE EXCEPTION 'member_automation_access_failed: rows=%', v_count; END IF;
END
$block$;
RESET ROLE;

-- Owner/admin can inspect their organization's agents, execution history,
-- finance, invitation records and settings.
SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000001',
  false
);
SET ROLE authenticated;
DO $block$
DECLARE
  v_count INTEGER;
BEGIN
  -- The organization receives 15 default agents from migration 017 in
  -- addition to the explicitly inserted smoke-test agent.
  SELECT count(*) INTO v_count
  FROM public.agents
  WHERE slug = 'agent-a';
  IF v_count <> 1 THEN RAISE EXCEPTION 'owner_agent_access_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count
  FROM public.agents
  WHERE organization_id = '10000000-0000-4000-8000-000000000001'
    AND slug <> 'agent-a';
  IF v_count <> 15 THEN RAISE EXCEPTION 'default_agent_seed_visibility_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.agent_executions;
  IF v_count <> 2 THEN RAISE EXCEPTION 'owner_execution_oversight_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.agent_messages;
  IF v_count <> 2 THEN RAISE EXCEPTION 'owner_transcript_oversight_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.financial_transactions;
  IF v_count <> 1 THEN RAISE EXCEPTION 'owner_finance_access_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.invitations;
  IF v_count <> 1 THEN RAISE EXCEPTION 'owner_invitation_access_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.system_settings;
  IF v_count <> 1 THEN RAISE EXCEPTION 'owner_settings_access_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.knowledge_documents;
  IF v_count <> 2 THEN RAISE EXCEPTION 'owner_knowledge_admin_access_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.organization_members;
  IF v_count <> 2 THEN RAISE EXCEPTION 'owner_directory_membership_visibility_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.organizations;
  IF v_count <> 1 THEN RAISE EXCEPTION 'owner_organization_visibility_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.profiles;
  IF v_count <> 2 THEN RAISE EXCEPTION 'owner_team_profile_visibility_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.invitations;
  IF v_count <> 1 THEN RAISE EXCEPTION 'owner_invitation_visibility_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.approval_requests;
  IF v_count <> 2 THEN RAISE EXCEPTION 'owner_approval_oversight_visibility_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.audit_logs;
  IF v_count <> 2 THEN RAISE EXCEPTION 'owner_audit_oversight_visibility_failed: rows=%', v_count; END IF;

  SELECT count(*) INTO v_count FROM public.automation_runs;
  IF v_count <> 0 THEN RAISE EXCEPTION 'unexpected_automation_seed_rows: rows=%', v_count; END IF;
END
$block$;
RESET ROLE;

-- An invitation token is accepted only by its invited e-mail address,
-- cannot be replayed, and grants the invitation's role exactly once.
SELECT pg_catalog.set_config('test.invitation_token', :'smoke_invitation_token', false);

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000003',
  false
);
SET ROLE authenticated;
DO $block$
BEGIN
  BEGIN
    PERFORM * FROM public.accept_organization_invitation(pg_catalog.current_setting('test.invitation_token'));
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM = 'invitation_invalid_or_expired' THEN
        RETURN;
      END IF;
      RAISE;
  END;

  RAISE EXCEPTION 'wrong_email_should_not_accept_invitation';
END
$block$;
RESET ROLE;

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000004',
  false
);
SET ROLE authenticated;
SELECT organization_id, role
FROM public.accept_organization_invitation(pg_catalog.current_setting('test.invitation_token'));
RESET ROLE;

-- Verify persisted state with the database test owner; invitation rows stay private.
DO $block$
DECLARE
  v_count INTEGER;
  v_role public.member_role;
BEGIN
  SELECT count(*), max(role::TEXT)::public.member_role
    INTO v_count, v_role
  FROM public.organization_members
  WHERE organization_id = '10000000-0000-4000-8000-000000000001'
    AND user_id = '00000000-0000-4000-8000-000000000004';

  IF v_count <> 1 OR v_role <> 'member' THEN
    RAISE EXCEPTION 'invitation_membership_not_created_once';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.invitations
    WHERE token = pg_catalog.encode(
        digest(pg_catalog.convert_to(pg_catalog.current_setting('test.invitation_token'), 'UTF8'), 'sha256'),
        'hex'
      )
      AND accepted_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'invitation_not_marked_as_accepted';
  END IF;
END
$block$;

SET ROLE authenticated;
DO $block$
BEGIN
  BEGIN
    PERFORM * FROM public.accept_organization_invitation(pg_catalog.current_setting('test.invitation_token'));
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN
      IF SQLERRM = 'invitation_invalid_or_expired' THEN
        RETURN;
      END IF;
      RAISE;
  END;

  RAISE EXCEPTION 'accepted_invitation_replay_should_fail';
END
$block$;
RESET ROLE;

-- Invitation creation is owner/admin-only and consumes a seat atomically.
SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000002',
  false
);
SET ROLE authenticated;
DO $block$
BEGIN
  BEGIN
    PERFORM * FROM public.create_team_invitation('member-denied@example.test', 'member');
  EXCEPTION
    WHEN SQLSTATE '42501' THEN
      IF SQLERRM = 'invitation_admin_required' THEN RETURN; END IF;
      RAISE;
  END;
  RAISE EXCEPTION 'ordinary_member_created_team_invitation';
END
$block$;
RESET ROLE;

-- Org B has one active member: exactly three pending invitations may reserve
-- the remaining seats. A duplicate or fifth seat must be rejected.
SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000003',
  false
);
SET ROLE authenticated;
SELECT invitation_id AS smoke_capacity_invite_1,
       invitation_token AS smoke_capacity_token_1
FROM public.create_team_invitation('seat-2@example.test', 'member')
\gset
-- Inspect the stored digest as the database test owner. The authenticated
-- role intentionally cannot read invitation rows directly (RLS boundary).
RESET ROLE;
SET search_path TO public, extensions;
SELECT 1 / CASE WHEN EXISTS (
  SELECT 1 FROM public.invitations
  WHERE email = 'seat-2@example.test'
    AND token = pg_catalog.encode(
      digest(pg_catalog.convert_to(:'smoke_capacity_token_1', 'UTF8'), 'sha256'),
      'hex'
    )
    AND token <> :'smoke_capacity_token_1'
) THEN 1 ELSE 0 END AS invitation_token_hash_at_rest;
SET ROLE authenticated;
SELECT invitation_id AS smoke_capacity_invite_2
FROM public.create_team_invitation('seat-3@example.test', 'member')
\gset
SELECT invitation_id AS smoke_capacity_invite_3
FROM public.create_team_invitation('seat-4@example.test', 'admin')
\gset

DO $block$
BEGIN
  BEGIN
    PERFORM * FROM public.create_team_invitation('seat-2@example.test', 'member');
  EXCEPTION
    WHEN SQLSTATE '23505' THEN
      IF SQLERRM = 'team_invitation_already_pending' THEN
        RETURN;
      END IF;
      RAISE;
  END;
  RAISE EXCEPTION 'duplicate_pending_invitation_should_fail';
END
$block$;

DO $block$
BEGIN
  BEGIN
    PERFORM * FROM public.create_team_invitation('seat-5@example.test', 'member');
  EXCEPTION
    WHEN SQLSTATE '23514' THEN
      IF SQLERRM = 'team_capacity_reached' THEN
        RETURN;
      END IF;
      RAISE;
  END;
  RAISE EXCEPTION 'fifth_team_seat_should_fail';
END
$block$;

DO $block$
BEGIN
  IF pg_catalog.has_table_privilege(current_user, 'public.invitations', 'INSERT')
     OR pg_catalog.has_table_privilege(current_user, 'public.invitations', 'UPDATE')
     OR pg_catalog.has_table_privilege(current_user, 'public.invitations', 'DELETE') THEN
    RAISE EXCEPTION 'authenticated_role_has_direct_invitation_write_privileges';
  END IF;
END
$block$;
RESET ROLE;

-- Check the complete application RLS inventory and function ACLs.
DO $block$
DECLARE
  v_count INTEGER;
  v_bad TEXT;
BEGIN
  SELECT count(*) INTO v_count FROM public.get_security_health();
  IF v_count <> 29 THEN RAISE EXCEPTION 'security_inventory_expected_29_tables_found_%', v_count; END IF;

  SELECT pg_catalog.string_agg(table_name, ', ')
    INTO v_bad
  FROM public.get_security_health()
  WHERE NOT rls_enabled OR policy_count < 1;
  IF v_bad IS NOT NULL THEN RAISE EXCEPTION 'rls_inventory_incomplete: %', v_bad; END IF;

  IF pg_catalog.has_function_privilege('anon', 'public.get_user_org_id()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon_can_execute_get_user_org_id';
  END IF;
  IF pg_catalog.has_function_privilege('anon', 'public.get_user_role(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon_can_execute_get_user_role';
  END IF;
  IF pg_catalog.has_function_privilege('authenticated', 'public.execute_approved_create_task(uuid,text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated_can_execute_approved_task_action';
  END IF;
  IF NOT pg_catalog.has_function_privilege('service_role', 'public.execute_approved_create_task(uuid,text,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'service_role_cannot_execute_approved_task_action';
  END IF;
  IF pg_catalog.has_table_privilege('authenticated', 'public.agent_executions', 'INSERT') THEN
    RAISE EXCEPTION 'authenticated_can_forge_agent_executions';
  END IF;
  IF pg_catalog.has_table_privilege('authenticated', 'public.agent_messages', 'INSERT') THEN
    RAISE EXCEPTION 'authenticated_can_forge_agent_messages';
  END IF;

  IF pg_catalog.has_table_privilege('authenticated', 'public.approval_requests', 'UPDATE')
     OR pg_catalog.has_table_privilege('authenticated', 'public.approval_requests', 'DELETE') THEN
    RAISE EXCEPTION 'authenticated_can_bypass_approval_transition_rpc';
  END IF;
  IF pg_catalog.has_table_privilege('authenticated', 'public.notifications', 'INSERT')
     OR pg_catalog.has_table_privilege('authenticated', 'public.notifications', 'DELETE')
     OR pg_catalog.has_table_privilege('authenticated', 'public.notifications', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated_has_unsafe_notification_table_privileges';
  END IF;
  IF NOT pg_catalog.has_column_privilege('authenticated', 'public.notifications', 'is_read', 'UPDATE') THEN
    RAISE EXCEPTION 'authenticated_cannot_mark_own_notification_read';
  END IF;
END
$block$;

-- Test the approval decision and idempotent task action with a real transaction.
SELECT pg_catalog.gen_random_uuid() AS smoke_approval_id \gset
WITH payload AS (
  SELECT pg_catalog.jsonb_build_object(
    'action', 'create_task',
    'source', 'migration-smoke-test',
    'payload', pg_catalog.jsonb_build_object(
      'title', 'Migration smoke task',
      'description', 'Created by the PostgreSQL migration smoke test.',
      'priority', 'high',
      'due_date', '2026-12-14',
      'assigned_to', '00000000-0000-4000-8000-000000000001',
      'project_id', NULL
    )
  ) AS value
)
INSERT INTO public.approval_requests (
  id, organization_id, initiated_by, action_type, action_description,
  parameters, parameters_hash, risk_level, reason, expected_outcome, status,
  expires_at
)
SELECT
  :'smoke_approval_id'::uuid,
  '10000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000001',
  'create_task',
  'Create an internal smoke-test task',
  payload.value,
  pg_catalog.encode(public.digest(payload.value::text, 'sha256'), 'hex'),
  'low',
  'Verify human approval and exactly-once task execution.',
  'Exactly one internal task is created.',
  'pending',
  pg_catalog.now() + INTERVAL '1 day'
FROM payload;

SELECT parameters_hash AS smoke_approval_hash
FROM public.approval_requests
WHERE id = :'smoke_approval_id'::uuid
\gset

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000001',
  false
);
SET ROLE authenticated;
SELECT decision_id
FROM public.decide_approval_request(
  :'smoke_approval_id'::uuid,
  'approved',
  'CI owner approval',
  :'smoke_approval_hash'
);
RESET ROLE;

SET ROLE service_role;
SELECT status
FROM public.execute_approved_create_task(
  :'smoke_approval_id'::uuid,
  :'smoke_approval_hash',
  '00000000-0000-4000-8000-000000000001'
);
SELECT status
FROM public.execute_approved_create_task(
  :'smoke_approval_id'::uuid,
  :'smoke_approval_hash',
  '00000000-0000-4000-8000-000000000001'
);
RESET ROLE;

SELECT 1 / CASE WHEN
  (SELECT count(*) FROM public.tasks WHERE title = 'Migration smoke task') = 1
  AND
  (SELECT attempts FROM public.approval_action_executions WHERE approval_request_id = :'smoke_approval_id'::uuid) = 2
  AND
  (SELECT status FROM public.approval_action_executions WHERE approval_request_id = :'smoke_approval_id'::uuid) = 'completed'
THEN 1 ELSE 0 END AS exactly_once_approved_task_execution;

-- The application proposal path must work as a normal authenticated member:
-- the member can create only their own pending request, cannot decide it,
-- and the owner-approved service action creates exactly one task.
SELECT pg_catalog.gen_random_uuid() AS smoke_member_proposal_id \gset
WITH payload AS (
  SELECT pg_catalog.jsonb_build_object(
    'action', 'create_task',
    'source', 'ai_agent',
    'payload', pg_catalog.jsonb_build_object(
      'title', 'Member-proposed approval task',
      'description', 'Created through the authenticated member proposal path.',
      'priority', 'medium',
      'due_date', '2026-12-15',
      'assigned_to', '00000000-0000-4000-8000-000000000002',
      'project_id', NULL
    )
  ) AS value
)
SELECT
  pg_catalog.set_config('test.member_proposal_id', :'smoke_member_proposal_id', false),
  pg_catalog.set_config(
    'test.member_proposal_parameters_hash',
    pg_catalog.encode(public.digest(payload.value::text, 'sha256'), 'hex'),
    false
  )
FROM payload;

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000002',
  false
);
SET ROLE authenticated;
INSERT INTO public.approval_requests (
  id, organization_id, agent_id, initiated_by, action_type, action_description,
  parameters, parameters_hash, risk_level, reason, expected_outcome, status, expires_at
)
VALUES (
  :'smoke_member_proposal_id'::uuid,
  '10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
  'create_task',
  'AI proposal: Member-proposed approval task',
  pg_catalog.jsonb_build_object(
    'action', 'create_task',
    'source', 'ai_agent',
    'payload', pg_catalog.jsonb_build_object(
      'title', 'Member-proposed approval task',
      'description', 'Created through the authenticated member proposal path.',
      'priority', 'medium',
      'due_date', '2026-12-15',
      'assigned_to', '00000000-0000-4000-8000-000000000002',
      'project_id', NULL
    )
  ),
  pg_catalog.current_setting('test.member_proposal_parameters_hash'),
  'low',
  'The member explicitly requested an internal task proposal.',
  'Create one internal task only after owner approval.',
  'pending',
  pg_catalog.now() + INTERVAL '1 day'
);

DO $block$
BEGIN
  BEGIN
    PERFORM * FROM public.decide_approval_request(
      pg_catalog.current_setting('test.member_proposal_id')::uuid,
      'approved',
      'member must not approve their own request',
      pg_catalog.current_setting('test.member_proposal_parameters_hash')
    );
  EXCEPTION
    WHEN SQLSTATE '42501' THEN
      IF SQLERRM = 'forbidden' THEN RETURN; END IF;
      RAISE;
  END;
  RAISE EXCEPTION 'ordinary_member_approved_their_own_task_request';
END
$block$;
RESET ROLE;

SELECT pg_catalog.set_config(
  'request.jwt.claim.sub',
  '00000000-0000-4000-8000-000000000001',
  false
);
SET ROLE authenticated;
SELECT decision_id
FROM public.decide_approval_request(
  :'smoke_member_proposal_id'::uuid,
  'approved',
  'Owner approved the member-proposed task.',
  pg_catalog.current_setting('test.member_proposal_parameters_hash')
);
RESET ROLE;

SET ROLE service_role;
SELECT status
FROM public.execute_approved_create_task(
  :'smoke_member_proposal_id'::uuid,
  pg_catalog.current_setting('test.member_proposal_parameters_hash'),
  '00000000-0000-4000-8000-000000000001'
);
SELECT status
FROM public.execute_approved_create_task(
  :'smoke_member_proposal_id'::uuid,
  pg_catalog.current_setting('test.member_proposal_parameters_hash'),
  '00000000-0000-4000-8000-000000000001'
);
RESET ROLE;

SELECT 1 / CASE WHEN
  (SELECT count(*) FROM public.tasks
   WHERE organization_id = '10000000-0000-4000-8000-000000000001'
     AND title = 'Member-proposed approval task') = 1
  AND
  (SELECT count(*) FROM public.automation_task_effects
   WHERE approval_request_id = :'smoke_member_proposal_id'::uuid) = 1
  AND
  (SELECT attempts FROM public.approval_action_executions
   WHERE approval_request_id = :'smoke_member_proposal_id'::uuid) = 2
  AND
  (SELECT status FROM public.approval_requests
   WHERE id = :'smoke_member_proposal_id'::uuid) = 'approved'
THEN 1 ELSE 0 END AS member_to_owner_task_approval_flow;

-- A lease may be claimed once; a concurrent/repeated claim must be rejected.
INSERT INTO public.automation_events (organization_id, event_key, event_type)
VALUES ('10000000-0000-4000-8000-000000000001', 'smoke-lease-event', 'smoke_test')
RETURNING id AS smoke_event_id
\gset

SET ROLE service_role;
SELECT public.claim_automation_event(
  '10000000-0000-4000-8000-000000000001',
  'smoke-lease-event'
) = :'smoke_event_id'::uuid AS first_lease_claimed;
SELECT public.claim_automation_event(
  '10000000-0000-4000-8000-000000000001',
  'smoke-lease-event'
) IS NULL AS duplicate_lease_rejected;
RESET ROLE;

-- The current account model permits one organization membership per user.
-- A second membership must fail without altering the existing membership.
DO $block$
DECLARE
  v_constraint_name TEXT;
BEGIN
  BEGIN
    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (
      '10000000-0000-4000-8000-000000000002',
      '00000000-0000-4000-8000-000000000002',
      'member'
    );
  EXCEPTION
    WHEN unique_violation THEN
      GET STACKED DIAGNOSTICS v_constraint_name = CONSTRAINT_NAME;
      IF v_constraint_name = 'organization_members_one_org_per_user_idx' THEN
        RETURN;
      END IF;
      RAISE;
  END;
  RAISE EXCEPTION 'second_organization_membership_should_fail';
END
$block$;



-- The final migration must leave a server-only readiness marker. This prevents
-- first-run setup from proceeding against a partially migrated database.
DO $block$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.magixa_schema_version
    WHERE version = '20261211000016'
  ) THEN
    RAISE EXCEPTION 'final_migration_readiness_marker_missing';
  END IF;
  IF pg_catalog.has_table_privilege('authenticated', 'public.magixa_schema_version', 'SELECT')
     OR pg_catalog.has_table_privilege('anon', 'public.magixa_schema_version', 'SELECT') THEN
    RAISE EXCEPTION 'schema_readiness_marker_must_remain_private';
  END IF;
END
$block$;
