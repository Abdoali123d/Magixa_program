-- MAGIXA AI — enforce the currently supported account/workspace model.
-- Each authenticated account belongs to exactly one organization.
-- Organization data remains multi-tenant and isolated; a person who needs a
-- separate workspace must use a separate account until active-org switching
-- is implemented end-to-end across APIs, RLS, and UI.
--
-- Safe failure: if existing data already has multi-org memberships, abort
-- instead of silently selecting or deleting a membership.

BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.organization_members
    GROUP BY user_id
    HAVING COUNT(DISTINCT organization_id) > 1
  ) THEN
    RAISE EXCEPTION
      'single_org_account_model_conflict: resolve multi-organization memberships before applying this migration';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS organization_members_one_org_per_user_idx
  ON public.organization_members (user_id);

COMMENT ON INDEX public.organization_members_one_org_per_user_idx IS
  'Enforces the current single-organization-per-account model. Remove only after active-organization context is implemented and tested across API and RLS.';

COMMIT;
