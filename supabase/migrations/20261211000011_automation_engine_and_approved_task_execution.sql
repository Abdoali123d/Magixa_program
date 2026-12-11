-- MAGIXA AI — hourly automation, approval execution, and idempotent internal actions
-- Apply after migrations 001–010. This migration adds no external sending or publishing.
BEGIN;

CREATE TABLE IF NOT EXISTS public.automation_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  run_key TEXT NOT NULL,
  schedule_name TEXT NOT NULL DEFAULT 'company-automation-hourly',
  status TEXT NOT NULL DEFAULT 'running'
    CHECK (status IN ('running', 'completed', 'failed')),
  leads_scanned INTEGER NOT NULL DEFAULT 0 CHECK (leads_scanned >= 0),
  proposals_created INTEGER NOT NULL DEFAULT 0 CHECK (proposals_created >= 0),
  tasks_created INTEGER NOT NULL DEFAULT 0 CHECK (tasks_created >= 0),
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  UNIQUE (organization_id, run_key)
);

CREATE TABLE IF NOT EXISTS public.automation_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL,
  event_type TEXT NOT NULL,
  subject_id UUID,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'detected'
    CHECK (status IN ('detected', 'claiming', 'approval_pending', 'completed', 'dismissed', 'error')),
  claim_expires_at TIMESTAMPTZ,
  approval_request_id UUID REFERENCES public.approval_requests(id) ON DELETE SET NULL,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, event_key)
);

CREATE TABLE IF NOT EXISTS public.approval_action_executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  approval_request_id UUID NOT NULL UNIQUE
    REFERENCES public.approval_requests(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 1 CHECK (attempts >= 1),
  result JSONB,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

-- An immutable mapping makes a task created from an approval idempotent even if
-- the approval endpoint or scheduler retries after a network interruption.
CREATE TABLE IF NOT EXISTS public.automation_task_effects (
  approval_request_id UUID PRIMARY KEY
    REFERENCES public.approval_requests(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  task_id UUID NOT NULL UNIQUE REFERENCES public.tasks(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One approval can be generated for each deduplicated lead-follow-up event,
-- even if a worker crashes after inserting the approval but before linking the event.
CREATE UNIQUE INDEX IF NOT EXISTS idx_approval_requests_automation_event
  ON public.approval_requests (organization_id, (parameters ->> 'event_key'))
  WHERE action_type = 'create_task' AND (parameters ? 'event_key');

CREATE INDEX IF NOT EXISTS idx_automation_runs_org_started
  ON public.automation_runs (organization_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_automation_events_org_created
  ON public.automation_events (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_automation_events_claimable
  ON public.automation_events (status, claim_expires_at)
  WHERE status IN ('detected', 'claiming', 'error');
CREATE INDEX IF NOT EXISTS idx_approval_action_executions_org_created
  ON public.approval_action_executions (organization_id, started_at DESC);

ALTER TABLE public.automation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_action_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_task_effects ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.automation_runs,
  public.automation_events,
  public.approval_action_executions,
  public.automation_task_effects
FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE
  public.automation_runs,
  public.automation_events,
  public.approval_action_executions,
  public.automation_task_effects
TO authenticated;
GRANT ALL PRIVILEGES ON TABLE
  public.automation_runs,
  public.automation_events,
  public.approval_action_executions,
  public.automation_task_effects
TO service_role;

DROP POLICY IF EXISTS automation_runs_admin_read ON public.automation_runs;
CREATE POLICY automation_runs_admin_read ON public.automation_runs
  FOR SELECT TO authenticated
  USING (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  );

DROP POLICY IF EXISTS automation_events_admin_read ON public.automation_events;
CREATE POLICY automation_events_admin_read ON public.automation_events
  FOR SELECT TO authenticated
  USING (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  );

DROP POLICY IF EXISTS approval_action_executions_admin_read ON public.approval_action_executions;
CREATE POLICY approval_action_executions_admin_read ON public.approval_action_executions
  FOR SELECT TO authenticated
  USING (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  );

DROP POLICY IF EXISTS automation_task_effects_admin_read ON public.automation_task_effects;
CREATE POLICY automation_task_effects_admin_read ON public.automation_task_effects
  FOR SELECT TO authenticated
  USING (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  );

-- Atomically lease an event so overlapping scheduler invocations cannot create
-- duplicate approvals. A crashed worker's lease is reclaimable after five minutes.
CREATE OR REPLACE FUNCTION public.claim_automation_event(
  p_organization_id UUID,
  p_event_key TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_event_id UUID;
BEGIN
  UPDATE public.automation_events
  SET
    status = 'claiming',
    claim_expires_at = pg_catalog.now() + INTERVAL '5 minutes',
    updated_at = pg_catalog.now(),
    last_error = NULL
  WHERE organization_id = p_organization_id
    AND event_key = p_event_key
    AND (
      status IN ('detected', 'error')
      OR (status = 'claiming' AND claim_expires_at < pg_catalog.now())
    )
  RETURNING id INTO v_event_id;

  RETURN v_event_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.claim_automation_event(UUID, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_automation_event(UUID, TEXT)
  TO service_role;

-- Execute only the narrow, internal create-task action. The approval row is locked
-- before checking state, and the effect mapping ensures exactly one task per approval.
-- This function cannot send messages, publish content, spend money, or call externals.
CREATE OR REPLACE FUNCTION public.execute_approved_create_task(
  p_approval_request_id UUID,
  p_expected_parameters_hash TEXT,
  p_approver_id UUID
)
RETURNS TABLE(status TEXT, task_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_approval public.approval_requests%ROWTYPE;
  v_payload JSONB;
  v_task_id UUID;
  v_title TEXT;
  v_description TEXT;
  v_priority public.priority_level;
  v_due_date DATE;
  v_assigned_to UUID;
  v_project_id UUID;
  v_error TEXT;
BEGIN
  SELECT * INTO v_approval
  FROM public.approval_requests
  WHERE id = p_approval_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT 'failed'::TEXT, NULL::UUID, 'approval_not_found'::TEXT;
    RETURN;
  END IF;

  IF v_approval.status <> 'approved' THEN
    RETURN QUERY SELECT 'skipped'::TEXT, NULL::UUID, 'approval_not_approved'::TEXT;
    RETURN;
  END IF;

  IF v_approval.parameters_hash IS DISTINCT FROM p_expected_parameters_hash THEN
    RETURN QUERY SELECT 'failed'::TEXT, NULL::UUID, 'approval_parameters_hash_mismatch'::TEXT;
    RETURN;
  END IF;

  IF v_approval.action_type <> 'create_task'
     OR v_approval.parameters ->> 'action' <> 'create_task' THEN
    RETURN QUERY SELECT 'skipped'::TEXT, NULL::UUID, 'unsupported_action_type'::TEXT;
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.organization_members AS om
    WHERE om.organization_id = v_approval.organization_id
      AND om.user_id = p_approver_id
      AND om.role IN ('owner', 'admin')
  ) THEN
    RETURN QUERY SELECT 'failed'::TEXT, NULL::UUID, 'approver_not_admin_of_organization'::TEXT;
    RETURN;
  END IF;

  SELECT effect.task_id INTO v_task_id
  FROM public.automation_task_effects AS effect
  WHERE effect.approval_request_id = p_approval_request_id;

  IF FOUND THEN
    INSERT INTO public.approval_action_executions (
      organization_id, approval_request_id, action_type, status, attempts,
      result, started_at, completed_at
    )
    VALUES (
      v_approval.organization_id, p_approval_request_id, 'create_task', 'completed', 1,
      pg_catalog.jsonb_build_object('task_id', v_task_id), pg_catalog.now(), pg_catalog.now()
    )
    ON CONFLICT (approval_request_id) DO UPDATE
      SET status = 'completed',
          attempts = public.approval_action_executions.attempts + 1,
          result = EXCLUDED.result,
          error_message = NULL,
          completed_at = EXCLUDED.completed_at;

    RETURN QUERY SELECT 'completed'::TEXT, v_task_id, 'task_already_created'::TEXT;
    RETURN;
  END IF;

  v_payload := v_approval.parameters -> 'payload';
  IF pg_catalog.jsonb_typeof(v_payload) <> 'object' THEN
    RAISE EXCEPTION 'invalid_task_payload';
  END IF;

  v_title := pg_catalog.btrim(v_payload ->> 'title');
  IF v_title IS NULL OR pg_catalog.char_length(v_title) < 2 OR pg_catalog.char_length(v_title) > 300 THEN
    RAISE EXCEPTION 'invalid_task_title';
  END IF;

  v_description := NULLIF(v_payload ->> 'description', '');
  IF v_description IS NOT NULL AND pg_catalog.char_length(v_description) > 2000 THEN
    RAISE EXCEPTION 'invalid_task_description';
  END IF;

  v_priority := COALESCE(NULLIF(v_payload ->> 'priority', '')::public.priority_level, 'medium');
  v_due_date := NULLIF(v_payload ->> 'due_date', '')::DATE;
  v_assigned_to := COALESCE(NULLIF(v_payload ->> 'assigned_to', '')::UUID, p_approver_id);
  v_project_id := NULLIF(v_payload ->> 'project_id', '')::UUID;

  IF NOT EXISTS (
    SELECT 1 FROM public.organization_members AS om
    WHERE om.organization_id = v_approval.organization_id
      AND om.user_id = v_assigned_to
  ) THEN
    RAISE EXCEPTION 'task_assignee_not_org_member';
  END IF;

  IF v_project_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.projects AS project
    WHERE project.id = v_project_id
      AND project.organization_id = v_approval.organization_id
  ) THEN
    RAISE EXCEPTION 'task_project_not_in_organization';
  END IF;

  INSERT INTO public.tasks (
    organization_id, project_id, title, description, status, priority,
    assigned_to, due_date, created_by
  )
  VALUES (
    v_approval.organization_id, v_project_id, v_title, v_description,
    'todo', v_priority, v_assigned_to, v_due_date, p_approver_id
  )
  RETURNING id INTO v_task_id;

  INSERT INTO public.automation_task_effects (
    approval_request_id, organization_id, task_id
  )
  VALUES (
    p_approval_request_id, v_approval.organization_id, v_task_id
  );

  INSERT INTO public.approval_action_executions (
    organization_id, approval_request_id, action_type, status, attempts,
    result, started_at, completed_at
  )
  VALUES (
    v_approval.organization_id, p_approval_request_id, 'create_task', 'completed', 1,
    pg_catalog.jsonb_build_object('task_id', v_task_id), pg_catalog.now(), pg_catalog.now()
  )
  ON CONFLICT (approval_request_id) DO UPDATE
    SET status = 'completed',
        attempts = public.approval_action_executions.attempts + 1,
        result = EXCLUDED.result,
        error_message = NULL,
        completed_at = EXCLUDED.completed_at;

  RETURN QUERY SELECT 'completed'::TEXT, v_task_id, 'task_created'::TEXT;
  RETURN;

EXCEPTION WHEN OTHERS THEN
  GET STACKED DIAGNOSTICS v_error = MESSAGE_TEXT;

  INSERT INTO public.approval_action_executions (
    organization_id, approval_request_id, action_type, status, attempts,
    error_message, started_at
  )
  VALUES (
    v_approval.organization_id, p_approval_request_id, 'create_task', 'failed', 1,
    pg_catalog.left(COALESCE(v_error, 'execution_failed'), 500), pg_catalog.now()
  )
  ON CONFLICT (approval_request_id) DO UPDATE
    SET status = 'failed',
        attempts = public.approval_action_executions.attempts + 1,
        error_message = pg_catalog.left(COALESCE(v_error, 'execution_failed'), 500),
        completed_at = NULL;

  RETURN QUERY SELECT 'failed'::TEXT, NULL::UUID, pg_catalog.left(COALESCE(v_error, 'execution_failed'), 500);
END;
$function$;

REVOKE ALL ON FUNCTION public.execute_approved_create_task(UUID, TEXT, UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_approved_create_task(UUID, TEXT, UUID)
  TO service_role;

COMMENT ON TABLE public.automation_events IS
  'Deduplicated, organization-scoped events detected by the scheduled internal automation engine.';
COMMENT ON TABLE public.approval_action_executions IS
  'Auditable execution result for allow-listed actions after a human approval.';
COMMENT ON TABLE public.automation_task_effects IS
  'Idempotency map: one task effect per approved action.';

-- Keep the QA RLS inventory aware of the new automation tables.
CREATE OR REPLACE FUNCTION public.get_security_health()
RETURNS TABLE(table_name TEXT, rls_enabled BOOLEAN, policy_count INTEGER)
LANGUAGE SQL
SECURITY DEFINER
STABLE
SET search_path = pg_catalog, public
AS $function$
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
    ('integrations'), ('notifications'), ('system_settings'), ('marketing_campaigns'),
    ('ai_usage_limits'), ('automation_runs'), ('automation_events'),
    ('approval_action_executions'), ('automation_task_effects')
  ) AS expected(table_name)
  LEFT JOIN pg_class AS c
    ON c.relname = expected.table_name
   AND c.relnamespace = 'public'::REGnamespace
  LEFT JOIN pg_policy AS p ON p.polrelid = c.oid
  GROUP BY expected.table_name, c.relrowsecurity
  ORDER BY expected.table_name;
$function$;

REVOKE ALL ON FUNCTION public.get_security_health() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_security_health() TO authenticated;

COMMIT;
