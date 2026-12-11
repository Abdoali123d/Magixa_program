-- MAGIXA AI — secure, idempotent organization invitation acceptance
-- Apply after migrations 001–011.
BEGIN;

CREATE OR REPLACE FUNCTION public.accept_organization_invitation(p_token TEXT)
RETURNS TABLE(organization_id UUID, role public.member_role)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  v_user_id UUID;
  v_user_email TEXT;
  v_invitation public.invitations%ROWTYPE;
  v_existing_role public.member_role;
  v_effective_role public.member_role;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'unauthorized' USING ERRCODE = '28000';
  END IF;

  IF p_token IS NULL OR pg_catalog.length(p_token) < 32 OR pg_catalog.length(p_token) > 128 THEN
    RAISE EXCEPTION 'invitation_invalid_or_expired' USING ERRCODE = '22023';
  END IF;

  SELECT pg_catalog.lower(pg_catalog.btrim(u.email))
    INTO v_user_email
  FROM auth.users AS u
  WHERE u.id = v_user_id;

  IF v_user_email IS NULL THEN
    RAISE EXCEPTION 'authenticated_email_required' USING ERRCODE = '42501';
  END IF;

  SELECT i.*
    INTO v_invitation
  FROM public.invitations AS i
  WHERE i.token = p_token
    AND pg_catalog.lower(pg_catalog.btrim(i.email)) = v_user_email
    AND i.accepted_at IS NULL
    AND i.expires_at > pg_catalog.now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'invitation_invalid_or_expired' USING ERRCODE = 'P0001';
  END IF;

  SELECT om.role
    INTO v_existing_role
  FROM public.organization_members AS om
  WHERE om.organization_id = v_invitation.organization_id
    AND om.user_id = v_user_id;

  IF FOUND THEN
    -- Do not silently upgrade/downgrade an existing member's role via an invite.
    v_effective_role := v_existing_role;
  ELSE
    INSERT INTO public.organization_members (
      organization_id, user_id, role, invited_by
    )
    VALUES (
      v_invitation.organization_id,
      v_user_id,
      v_invitation.role,
      v_invitation.invited_by
    )
    ON CONFLICT ON CONSTRAINT organization_members_organization_id_user_id_key DO NOTHING;

    SELECT om.role
      INTO v_effective_role
    FROM public.organization_members AS om
    WHERE om.organization_id = v_invitation.organization_id
      AND om.user_id = v_user_id;

    IF v_effective_role IS NULL THEN
      RAISE EXCEPTION 'invitation_membership_failed' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  UPDATE public.invitations
  SET accepted_at = pg_catalog.now()
  WHERE id = v_invitation.id
    AND accepted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'invitation_already_accepted' USING ERRCODE = 'P0001';
  END IF;

  RETURN QUERY SELECT v_invitation.organization_id, v_effective_role;
END;
$function$;

REVOKE ALL ON FUNCTION public.accept_organization_invitation(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_organization_invitation(TEXT) TO authenticated;

COMMENT ON FUNCTION public.accept_organization_invitation(TEXT) IS
  'Accepts a pending invitation only for auth.uid() with the exact invited email. Uses row locking and marks the invitation consumed atomically.';

COMMIT;
