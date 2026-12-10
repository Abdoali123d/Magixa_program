-- MAGIXA AI — tenant relationship integrity and notification write scope
-- Apply after 001_initial_schema.sql and 002_security_hardening.sql.
-- Test on a disposable Supabase project before any production use.
BEGIN;

-- Enforce that an optional foreign-key reference points to a row in the
-- same organization. Existing foreign keys continue to enforce row existence
-- and preserve their current ON DELETE behavior.
CREATE OR REPLACE FUNCTION public.enforce_same_org_reference()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_reference_id UUID;
  v_matches BOOLEAN;
BEGIN
  v_reference_id := NULLIF(pg_catalog.to_jsonb(NEW) ->> TG_ARGV[1], '')::UUID;
  IF v_reference_id IS NULL THEN
    RETURN NEW;
  END IF;

  EXECUTE pg_catalog.format(
    'SELECT EXISTS (SELECT 1 FROM public.%I WHERE id = $1 AND organization_id = $2)',
    TG_ARGV[0]
  )
  INTO v_matches
  USING v_reference_id, NEW.organization_id;

  IF NOT COALESCE(v_matches, false) THEN
    RAISE EXCEPTION 'cross_organization_reference: %.% -> %',
      TG_TABLE_NAME, TG_ARGV[1], TG_ARGV[0]
      USING ERRCODE = '23503';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_same_org_reference() FROM PUBLIC, anon, authenticated;

-- Parent-row references carrying organization_id on both sides.
DROP TRIGGER IF EXISTS contacts_customer_same_org ON public.contacts;
CREATE TRIGGER contacts_customer_same_org
  BEFORE INSERT OR UPDATE OF organization_id, customer_id ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('customers', 'customer_id');

DROP TRIGGER IF EXISTS contacts_lead_same_org ON public.contacts;
CREATE TRIGGER contacts_lead_same_org
  BEFORE INSERT OR UPDATE OF organization_id, lead_id ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('leads', 'lead_id');

DROP TRIGGER IF EXISTS opportunities_lead_same_org ON public.sales_opportunities;
CREATE TRIGGER opportunities_lead_same_org
  BEFORE INSERT OR UPDATE OF organization_id, lead_id ON public.sales_opportunities
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('leads', 'lead_id');

DROP TRIGGER IF EXISTS opportunities_customer_same_org ON public.sales_opportunities;
CREATE TRIGGER opportunities_customer_same_org
  BEFORE INSERT OR UPDATE OF organization_id, customer_id ON public.sales_opportunities
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('customers', 'customer_id');

DROP TRIGGER IF EXISTS communications_lead_same_org ON public.communication_records;
CREATE TRIGGER communications_lead_same_org
  BEFORE INSERT OR UPDATE OF organization_id, lead_id ON public.communication_records
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('leads', 'lead_id');

DROP TRIGGER IF EXISTS communications_customer_same_org ON public.communication_records;
CREATE TRIGGER communications_customer_same_org
  BEFORE INSERT OR UPDATE OF organization_id, customer_id ON public.communication_records
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('customers', 'customer_id');

DROP TRIGGER IF EXISTS communications_contact_same_org ON public.communication_records;
CREATE TRIGGER communications_contact_same_org
  BEFORE INSERT OR UPDATE OF organization_id, contact_id ON public.communication_records
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('contacts', 'contact_id');

DROP TRIGGER IF EXISTS projects_customer_same_org ON public.projects;
CREATE TRIGGER projects_customer_same_org
  BEFORE INSERT OR UPDATE OF organization_id, customer_id ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('customers', 'customer_id');

DROP TRIGGER IF EXISTS tasks_project_same_org ON public.tasks;
CREATE TRIGGER tasks_project_same_org
  BEFORE INSERT OR UPDATE OF organization_id, project_id ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('projects', 'project_id');

DROP TRIGGER IF EXISTS tasks_parent_same_org ON public.tasks;
CREATE TRIGGER tasks_parent_same_org
  BEFORE INSERT OR UPDATE OF organization_id, parent_task_id ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('tasks', 'parent_task_id');

DROP TRIGGER IF EXISTS finance_project_same_org ON public.financial_transactions;
CREATE TRIGGER finance_project_same_org
  BEFORE INSERT OR UPDATE OF organization_id, project_id ON public.financial_transactions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('projects', 'project_id');

DROP TRIGGER IF EXISTS executions_agent_same_org ON public.agent_executions;
CREATE TRIGGER executions_agent_same_org
  BEFORE INSERT OR UPDATE OF organization_id, agent_id ON public.agent_executions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('agents', 'agent_id');

DROP TRIGGER IF EXISTS approvals_agent_same_org ON public.approval_requests;
CREATE TRIGGER approvals_agent_same_org
  BEFORE INSERT OR UPDATE OF organization_id, agent_id ON public.approval_requests
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('agents', 'agent_id');

DROP TRIGGER IF EXISTS approvals_execution_same_org ON public.approval_requests;
CREATE TRIGGER approvals_execution_same_org
  BEFORE INSERT OR UPDATE OF organization_id, execution_id ON public.approval_requests
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('agent_executions', 'execution_id');

DROP TRIGGER IF EXISTS audit_agent_same_org ON public.audit_logs;
CREATE TRIGGER audit_agent_same_org
  BEFORE INSERT OR UPDATE OF organization_id, agent_id ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_same_org_reference('agents', 'agent_id');

-- User references on organization-owned rows must refer to a member of
-- that same organization. This prevents cross-tenant assignment/attribution.
CREATE OR REPLACE FUNCTION public.enforce_org_member_reference()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id UUID;
  v_is_member BOOLEAN;
BEGIN
  v_user_id := NULLIF(pg_catalog.to_jsonb(NEW) ->> TG_ARGV[0], '')::UUID;
  IF v_user_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members AS om
    WHERE om.organization_id = NEW.organization_id
      AND om.user_id = v_user_id
  )
  INTO v_is_member;

  IF NOT v_is_member THEN
    RAISE EXCEPTION 'user_not_member_of_row_organization: %.%',
      TG_TABLE_NAME, TG_ARGV[0]
      USING ERRCODE = '23503';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_org_member_reference() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS leads_assignee_same_org ON public.leads;
CREATE TRIGGER leads_assignee_same_org
  BEFORE INSERT OR UPDATE OF organization_id, assigned_to ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('assigned_to');
DROP TRIGGER IF EXISTS leads_creator_same_org ON public.leads;
CREATE TRIGGER leads_creator_same_org
  BEFORE INSERT OR UPDATE OF organization_id, created_by ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('created_by');

DROP TRIGGER IF EXISTS customers_creator_same_org ON public.customers;
CREATE TRIGGER customers_creator_same_org
  BEFORE INSERT OR UPDATE OF organization_id, created_by ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('created_by');

DROP TRIGGER IF EXISTS projects_creator_same_org ON public.projects;
CREATE TRIGGER projects_creator_same_org
  BEFORE INSERT OR UPDATE OF organization_id, created_by ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('created_by');

DROP TRIGGER IF EXISTS tasks_assignee_same_org ON public.tasks;
CREATE TRIGGER tasks_assignee_same_org
  BEFORE INSERT OR UPDATE OF organization_id, assigned_to ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('assigned_to');
DROP TRIGGER IF EXISTS tasks_creator_same_org ON public.tasks;
CREATE TRIGGER tasks_creator_same_org
  BEFORE INSERT OR UPDATE OF organization_id, created_by ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('created_by');

DROP TRIGGER IF EXISTS content_creator_same_org ON public.content_items;
CREATE TRIGGER content_creator_same_org
  BEFORE INSERT OR UPDATE OF organization_id, created_by ON public.content_items
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('created_by');
DROP TRIGGER IF EXISTS content_approver_same_org ON public.content_items;
CREATE TRIGGER content_approver_same_org
  BEFORE INSERT OR UPDATE OF organization_id, approved_by ON public.content_items
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('approved_by');

DROP TRIGGER IF EXISTS finance_recorder_same_org ON public.financial_transactions;
CREATE TRIGGER finance_recorder_same_org
  BEFORE INSERT OR UPDATE OF organization_id, recorded_by ON public.financial_transactions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('recorded_by');

DROP TRIGGER IF EXISTS communications_recorder_same_org ON public.communication_records;
CREATE TRIGGER communications_recorder_same_org
  BEFORE INSERT OR UPDATE OF organization_id, recorded_by ON public.communication_records
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('recorded_by');

DROP TRIGGER IF EXISTS invitations_inviter_same_org ON public.invitations;
CREATE TRIGGER invitations_inviter_same_org
  BEFORE INSERT OR UPDATE OF organization_id, invited_by ON public.invitations
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('invited_by');

DROP TRIGGER IF EXISTS approvals_initiator_same_org ON public.approval_requests;
CREATE TRIGGER approvals_initiator_same_org
  BEFORE INSERT OR UPDATE OF organization_id, initiated_by ON public.approval_requests
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('initiated_by');

DROP TRIGGER IF EXISTS executions_initiator_same_org ON public.agent_executions;
CREATE TRIGGER executions_initiator_same_org
  BEFORE INSERT OR UPDATE OF organization_id, initiated_by ON public.agent_executions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('initiated_by');

DROP TRIGGER IF EXISTS audit_actor_same_org ON public.audit_logs;
CREATE TRIGGER audit_actor_same_org
  BEFORE INSERT OR UPDATE OF organization_id, actor_id ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('actor_id');

-- Notification recipients must belong to the notification's organization.
DROP TRIGGER IF EXISTS notifications_recipient_same_org ON public.notifications;
CREATE TRIGGER notifications_recipient_same_org
  BEFORE INSERT OR UPDATE OF organization_id, user_id ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('user_id');

-- Supabase authenticated clients may mark their own notifications as read,
-- but cannot edit the title, body, link, owner, organization, or timestamp.
REVOKE UPDATE ON TABLE public.notifications FROM PUBLIC, anon, authenticated;
GRANT UPDATE (is_read) ON TABLE public.notifications TO authenticated;

-- Additional same-organization user attribution references.
DROP TRIGGER IF EXISTS opportunities_assignee_same_org ON public.sales_opportunities;
CREATE TRIGGER opportunities_assignee_same_org
  BEFORE INSERT OR UPDATE OF organization_id, assigned_to ON public.sales_opportunities
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('assigned_to');

DROP TRIGGER IF EXISTS members_inviter_same_org ON public.organization_members;
CREATE TRIGGER members_inviter_same_org
  BEFORE INSERT OR UPDATE OF organization_id, invited_by ON public.organization_members
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('invited_by');

DROP TRIGGER IF EXISTS knowledge_creator_same_org ON public.knowledge_documents;
CREATE TRIGGER knowledge_creator_same_org
  BEFORE INSERT OR UPDATE OF organization_id, created_by ON public.knowledge_documents
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('created_by');

DROP TRIGGER IF EXISTS settings_updater_same_org ON public.system_settings;
CREATE TRIGGER settings_updater_same_org
  BEFORE INSERT OR UPDATE OF organization_id, updated_by ON public.system_settings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('updated_by');

-- Approval decisions do not carry organization_id; resolve it through the
-- parent approval request before validating the decision author.
CREATE OR REPLACE FUNCTION public.enforce_approval_decision_member()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_org_id UUID;
  v_is_member BOOLEAN;
BEGIN
  SELECT ar.organization_id
    INTO v_org_id
    FROM public.approval_requests AS ar
   WHERE ar.id = NEW.approval_request_id;

  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'approval_request_not_found'
      USING ERRCODE = '23503';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.organization_members AS om
     WHERE om.organization_id = v_org_id
       AND om.user_id = NEW.decided_by
  ) INTO v_is_member;

  IF NOT COALESCE(v_is_member, false) THEN
    RAISE EXCEPTION 'approval_decider_not_member_of_organization'
      USING ERRCODE = '23503';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.enforce_approval_decision_member() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS approval_decision_member_same_org ON public.approval_decisions;
CREATE TRIGGER approval_decision_member_same_org
  BEFORE INSERT OR UPDATE OF approval_request_id, decided_by ON public.approval_decisions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_approval_decision_member();

COMMIT;
