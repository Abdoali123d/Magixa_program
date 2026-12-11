-- MAGIXA AI — persistent per-member AI request quota
-- Apply after migrations 001–007. Validate on a disposable Supabase project first.
BEGIN;

CREATE TABLE IF NOT EXISTS public.ai_usage_limits (
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  PRIMARY KEY (organization_id, user_id)
);

ALTER TABLE public.ai_usage_limits ENABLE ROW LEVEL SECURITY;

-- RLS inventory expects at least one policy. This explicit deny-all policy
-- documents the intentional RPC-only access model for every client role.
DROP POLICY IF EXISTS ai_usage_limits_no_direct_access ON public.ai_usage_limits;
CREATE POLICY ai_usage_limits_no_direct_access
  ON public.ai_usage_limits FOR ALL
  TO PUBLIC
  USING (false)
  WITH CHECK (false);

-- The counter is private state. Clients must use the RPC, never query or write it.
REVOKE ALL ON TABLE public.ai_usage_limits FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.consume_ai_request()
RETURNS TABLE(allowed BOOLEAN, retry_after_seconds INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  v_user_id UUID;
  v_org_id UUID;
  v_window_started_at TIMESTAMPTZ;
  v_request_count INTEGER;
  v_window_seconds CONSTANT INTEGER := 600;
  v_max_requests CONSTANT INTEGER := 30;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'unauthorized' USING ERRCODE = '28000';
  END IF;

  v_org_id := public.get_user_org_id();
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'organization_membership_required' USING ERRCODE = '42501';
  END IF;

  -- ON CONFLICT serializes concurrent requests on the same user/org counter.
  -- Counts are capped at max+1 so repeated blocked calls cannot grow the row.
  INSERT INTO public.ai_usage_limits AS quota (
    organization_id,
    user_id,
    window_started_at,
    request_count
  )
  VALUES (v_org_id, v_user_id, now(), 1)
  ON CONFLICT (organization_id, user_id)
  DO UPDATE SET
    window_started_at = CASE
      WHEN quota.window_started_at <= now() - pg_catalog.make_interval(secs => v_window_seconds)
        THEN now()
      ELSE quota.window_started_at
    END,
    request_count = CASE
      WHEN quota.window_started_at <= now() - pg_catalog.make_interval(secs => v_window_seconds)
        THEN 1
      ELSE LEAST(quota.request_count + 1, v_max_requests + 1)
    END
  RETURNING window_started_at, request_count
  INTO v_window_started_at, v_request_count;

  IF v_request_count > v_max_requests THEN
    RETURN QUERY SELECT
      false,
      GREATEST(
        1,
        CEIL(EXTRACT(EPOCH FROM (
          v_window_started_at
          + pg_catalog.make_interval(secs => v_window_seconds)
          - now()
        )))::INTEGER
      );
    RETURN;
  END IF;

  RETURN QUERY SELECT true, 0;
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_ai_request() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_ai_request() TO authenticated;

-- Include the private quota counter in the application's RLS inventory.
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
    ('ai_usage_limits')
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
