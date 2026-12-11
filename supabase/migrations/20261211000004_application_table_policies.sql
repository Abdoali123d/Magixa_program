-- MAGIXA AI — explicit CRUD policies for application-backed business tables
-- Apply after 001, 002, and 003. Tested only through CI/static review until
-- exercised against a disposable Supabase project.
BEGIN;

-- Core CRM and delivery records: members may manage rows in their resolved org.
DROP POLICY IF EXISTS members_manage_org_leads ON public.leads;
CREATE POLICY members_manage_org_leads
  ON public.leads FOR ALL
  USING (organization_id = public.get_user_org_id())
  WITH CHECK (organization_id = public.get_user_org_id());

DROP POLICY IF EXISTS members_manage_org_customers ON public.customers;
CREATE POLICY members_manage_org_customers
  ON public.customers FOR ALL
  USING (organization_id = public.get_user_org_id())
  WITH CHECK (organization_id = public.get_user_org_id());

DROP POLICY IF EXISTS members_manage_org_projects ON public.projects;
CREATE POLICY members_manage_org_projects
  ON public.projects FOR ALL
  USING (organization_id = public.get_user_org_id())
  WITH CHECK (organization_id = public.get_user_org_id());

DROP POLICY IF EXISTS members_manage_org_tasks ON public.tasks;
CREATE POLICY members_manage_org_tasks
  ON public.tasks FOR ALL
  USING (organization_id = public.get_user_org_id())
  WITH CHECK (organization_id = public.get_user_org_id());

DROP POLICY IF EXISTS "members_see_org_content" ON public.content_items;
-- Content is readable within the organization, but authenticated members can
-- only create/edit/delete drafts and review items. Approval/publishing is not
-- exposed through this table policy; it needs a separate trusted workflow.
DROP POLICY IF EXISTS members_read_org_content ON public.content_items;
CREATE POLICY members_read_org_content
  ON public.content_items FOR SELECT
  USING (organization_id = public.get_user_org_id());

DROP POLICY IF EXISTS members_create_org_draft_content ON public.content_items;
CREATE POLICY members_create_org_draft_content
  ON public.content_items FOR INSERT
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND created_by = auth.uid()
    AND status IN ('draft', 'review')
  );

DROP POLICY IF EXISTS members_update_org_draft_content ON public.content_items;
CREATE POLICY members_update_org_draft_content
  ON public.content_items FOR UPDATE
  USING (
    organization_id = public.get_user_org_id()
    AND status IN ('draft', 'review')
  )
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND status IN ('draft', 'review')
  );

DROP POLICY IF EXISTS members_delete_org_draft_content ON public.content_items;
CREATE POLICY members_delete_org_draft_content
  ON public.content_items FOR DELETE
  USING (
    organization_id = public.get_user_org_id()
    AND status IN ('draft', 'review')
  );

-- Financial records are owner/admin-only at the database layer as well as in
-- the API. This protects against direct PostgREST calls bypassing the route.
DROP POLICY IF EXISTS admins_manage_org_finance ON public.financial_transactions;
CREATE POLICY admins_manage_org_finance
  ON public.financial_transactions FOR ALL
  USING (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  )
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND public.get_user_role(organization_id) IN ('owner', 'admin')
  );

COMMIT;
