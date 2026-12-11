-- MAGIXA AI — force approval transitions through the atomic RPC
-- Apply after migrations 001–004.
BEGIN;

-- A direct UPDATE could otherwise bypass the hash/expiry/concurrency checks.
DROP POLICY IF EXISTS admins_update_org_approvals ON public.approval_requests;
REVOKE UPDATE ON TABLE public.approval_requests FROM PUBLIC, anon, authenticated;

-- A direct INSERT could create a decision without the atomic status transition.
DROP POLICY IF EXISTS admins_create_org_approval_decisions ON public.approval_decisions;
REVOKE INSERT ON TABLE public.approval_decisions FROM PUBLIC, anon, authenticated;

-- The RPC performs its own auth.uid(), membership, role, organization, pending
-- status, expiry, and exact-parameters-hash checks before changing either row.
-- SECURITY DEFINER is required now that direct client writes are revoked.
ALTER FUNCTION public.decide_approval_request(UUID, TEXT, TEXT, TEXT) SECURITY DEFINER;
ALTER FUNCTION public.decide_approval_request(UUID, TEXT, TEXT, TEXT)
  SET search_path = pg_catalog, public, auth;

REVOKE ALL ON FUNCTION public.decide_approval_request(UUID, TEXT, TEXT, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.decide_approval_request(UUID, TEXT, TEXT, TEXT)
  TO authenticated;

COMMIT;
