-- MAGIXA AI — organization-scoped marketing campaign persistence
-- Apply after migrations 001–006. Validate on a disposable Supabase project first.
BEGIN;

CREATE TABLE IF NOT EXISTS public.marketing_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 200),
  objective TEXT,
  platform TEXT NOT NULL CHECK (
    platform IN ('فيسبوك', 'إنستغرام', 'لينكدإن', 'تيك توك', 'واتساب', 'عضوي / محتوى', 'متعدد')
  ),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'ended')),
  start_date DATE,
  end_date DATE,
  notes TEXT,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT marketing_campaigns_valid_date_range
    CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_org_created
  ON public.marketing_campaigns (organization_id, created_at DESC);

ALTER TABLE public.marketing_campaigns ENABLE ROW LEVEL SECURITY;

-- Members can read and create campaigns in their resolved organization.
-- created_by is immutable for clients: UPDATE is granted only on editable fields.
REVOKE ALL ON TABLE public.marketing_campaigns FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.marketing_campaigns TO authenticated;
GRANT UPDATE (name, objective, platform, status, start_date, end_date, notes)
  ON TABLE public.marketing_campaigns TO authenticated;

DROP POLICY IF EXISTS marketing_campaigns_read_org ON public.marketing_campaigns;
CREATE POLICY marketing_campaigns_read_org
  ON public.marketing_campaigns FOR SELECT
  USING (organization_id = public.get_user_org_id());

DROP POLICY IF EXISTS marketing_campaigns_create_org ON public.marketing_campaigns;
CREATE POLICY marketing_campaigns_create_org
  ON public.marketing_campaigns FOR INSERT
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND created_by = auth.uid()
  );

DROP POLICY IF EXISTS marketing_campaigns_update_org ON public.marketing_campaigns;
CREATE POLICY marketing_campaigns_update_org
  ON public.marketing_campaigns FOR UPDATE
  USING (
    organization_id = public.get_user_org_id()
    AND (
      created_by = auth.uid()
      OR public.get_user_role(organization_id) IN ('owner', 'admin')
    )
  )
  WITH CHECK (organization_id = public.get_user_org_id());

DROP POLICY IF EXISTS marketing_campaigns_delete_org ON public.marketing_campaigns;
CREATE POLICY marketing_campaigns_delete_org
  ON public.marketing_campaigns FOR DELETE
  USING (
    organization_id = public.get_user_org_id()
    AND (
      created_by = auth.uid()
      OR public.get_user_role(organization_id) IN ('owner', 'admin')
    )
  );

DROP TRIGGER IF EXISTS marketing_campaigns_creator_same_org ON public.marketing_campaigns;
CREATE TRIGGER marketing_campaigns_creator_same_org
  BEFORE INSERT OR UPDATE OF organization_id, created_by ON public.marketing_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.enforce_org_member_reference('created_by');

DROP TRIGGER IF EXISTS marketing_campaigns_updated_at ON public.marketing_campaigns;
CREATE TRIGGER marketing_campaigns_updated_at
  BEFORE UPDATE ON public.marketing_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();


-- Keep the QA RLS inventory aware of the campaign table introduced here.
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
    ('integrations'), ('notifications'), ('system_settings'), ('marketing_campaigns')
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
