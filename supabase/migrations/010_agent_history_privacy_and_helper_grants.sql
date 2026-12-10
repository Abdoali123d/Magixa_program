-- MAGIXA AI — private agent execution history and hardened helper grants
-- Apply after migrations 001–009. Test on a disposable Supabase project first.
BEGIN;

-- Agent execution records contain user prompts, status, and execution metadata.
-- Members may read only their own runs; owners/admins may read organization history.
DROP POLICY IF EXISTS members_read_org_agent_executions ON public.agent_executions;
DROP POLICY IF EXISTS members_read_own_or_admin_agent_executions ON public.agent_executions;
CREATE POLICY members_read_own_or_admin_agent_executions
  ON public.agent_executions FOR SELECT
  USING (
    organization_id = public.get_user_org_id()
    AND (
      initiated_by = auth.uid()
      OR public.get_user_role(organization_id) IN ('owner', 'admin')
    )
  );

-- A transcript inherits the visibility of its parent execution.
DROP POLICY IF EXISTS members_read_org_agent_messages ON public.agent_messages;
DROP POLICY IF EXISTS members_read_own_or_admin_agent_messages ON public.agent_messages;
CREATE POLICY members_read_own_or_admin_agent_messages
  ON public.agent_messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.agent_executions AS ae
      WHERE ae.id = execution_id
        AND ae.organization_id = public.get_user_org_id()
        AND (
          ae.initiated_by = auth.uid()
          OR public.get_user_role(ae.organization_id) IN ('owner', 'admin')
        )
    )
  );

-- Only the authenticated server route, after verifying the user and membership,
-- writes executions and messages using the server-side service-role client.
-- Authenticated clients must not forge or alter execution history directly.
DROP POLICY IF EXISTS members_create_own_agent_executions ON public.agent_executions;
DROP POLICY IF EXISTS owners_update_org_agent_executions ON public.agent_executions;
DROP POLICY IF EXISTS members_manage_org_agent_messages ON public.agent_messages;
REVOKE ALL PRIVILEGES
  ON TABLE public.agent_executions, public.agent_messages
  FROM PUBLIC, anon, authenticated;
GRANT SELECT
  ON TABLE public.agent_executions, public.agent_messages
  TO authenticated;
GRANT ALL PRIVILEGES
  ON TABLE public.agent_executions, public.agent_messages
  TO service_role;

-- These helpers are used by authenticated RLS policies. They return only the
-- caller's own membership context, so anonymous execution is unnecessary.
REVOKE ALL ON FUNCTION public.get_user_org_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_user_role(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_org_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_role(UUID) TO authenticated;

-- Keep the shared timestamp trigger independent of caller-controlled search_path.
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$function$;

COMMIT;
