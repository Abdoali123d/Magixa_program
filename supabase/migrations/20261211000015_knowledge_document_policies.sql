-- MAGIXA AI — enable scoped access to knowledge documents.
-- Members can manage non-confidential documents in their organization.
-- Confidential documents are visible and writable only by owners/admins.
BEGIN;

DROP POLICY IF EXISTS members_manage_org_knowledge_documents
  ON public.knowledge_documents;

CREATE POLICY members_manage_org_knowledge_documents
  ON public.knowledge_documents
  FOR ALL
  USING (
    organization_id = public.get_user_org_id()
    AND (
      NOT is_confidential
      OR public.get_user_role(organization_id) IN ('owner', 'admin')
    )
  )
  WITH CHECK (
    organization_id = public.get_user_org_id()
    AND (
      NOT is_confidential
      OR public.get_user_role(organization_id) IN ('owner', 'admin')
    )
  );

COMMIT;
