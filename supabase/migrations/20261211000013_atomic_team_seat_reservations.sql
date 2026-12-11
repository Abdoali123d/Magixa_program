-- MAGIXA AI — atomic team-seat reservation and invitation write boundary
-- Apply after migrations 001–012.
BEGIN;

-- All invitation creation and acceptance operations for one organization use
-- the same transaction-scoped advisory lock. This prevents concurrent requests
-- from both observing the same remaining seat and overbooking the team.
CREATE OR REPLACE FUNCTION public.create_team_invitation(
  p_email TEXT,
  p_role public.member_role DEFAULT 'member'
)
RETURNS TABLE(
  invitation_id UUID,
  invited_email TEXT,
  invited_role public.member_role,
  invitation_token TEXT,
  invitation_expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  v_user_id UUID;
  v_org_id UUID;
  v_actor_role public.member_role;
  v_email TEXT;
  v_active_members INTEGER;
  v_pending_invitations INTEGER;
  v_invitation public.invitations%ROWTYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'unauthorized' USING ERRCODE = '28000';
  END IF;

  v_email := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_email, '')));
  IF pg_catalog.length(v_email) > 254
     OR v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
    RAISE EXCEPTION 'invalid_invitation_email' USING ERRCODE = '22023';
  END IF;

  IF p_role IS NULL OR p_role NOT IN ('admin'::public.member_role, 'member'::public.member_role) THEN
    RAISE EXCEPTION 'invalid_invitation_role' USING ERRCODE = '22023';
  END IF;

  SELECT om.organization_id, om.role
    INTO v_org_id, v_actor_role
  FROM public.organization_members AS om
  WHERE om.user_id = v_user_id
  ORDER BY om.joined_at ASC, om.id ASC
  LIMIT 1;

  IF v_org_id IS NULL OR v_actor_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'invitation_admin_required' USING ERRCODE = '42501';
  END IF;

  -- Serialize every seat reservation for this organization.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_org_id::TEXT, 0)
  );

  -- Re-check the actor's authority after the lock has been acquired.
  SELECT om.role
    INTO v_actor_role
  FROM public.organization_members AS om
  WHERE om.organization_id = v_org_id
    AND om.user_id = v_user_id;

  IF v_actor_role IS NULL OR v_actor_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'invitation_admin_required' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.organization_members AS om
    JOIN auth.users AS u ON u.id = om.user_id
    WHERE om.organization_id = v_org_id
      AND pg_catalog.lower(pg_catalog.btrim(u.email)) = v_email
  ) THEN
    RAISE EXCEPTION 'team_invitation_user_already_member' USING ERRCODE = '23505';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.invitations AS i
    WHERE i.organization_id = v_org_id
      AND pg_catalog.lower(pg_catalog.btrim(i.email)) = v_email
      AND i.accepted_at IS NULL
      AND i.expires_at > pg_catalog.now()
  ) THEN
    RAISE EXCEPTION 'team_invitation_already_pending' USING ERRCODE = '23505';
  END IF;

  SELECT pg_catalog.count(*)::INTEGER
    INTO v_active_members
  FROM public.organization_members AS om
  WHERE om.organization_id = v_org_id;

  SELECT pg_catalog.count(*)::INTEGER
    INTO v_pending_invitations
  FROM public.invitations AS i
  WHERE i.organization_id = v_org_id
    AND i.accepted_at IS NULL
    AND i.expires_at > pg_catalog.now();

  IF v_active_members + v_pending_invitations >= 4 THEN
    RAISE EXCEPTION 'team_capacity_reached' USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.invitations (
    organization_id, email, role, invited_by
  )
  VALUES (
    v_org_id, v_email, p_role, v_user_id
  )
  RETURNING * INTO v_invitation;

  RETURN QUERY
  SELECT
    v_invitation.id,
    v_invitation.email,
    v_invitation.role,
    v_invitation.token,
    v_invitation.expires_at;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_team_invitation(TEXT, public.member_role)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_team_invitation(TEXT, public.member_role)
  TO authenticated;

-- Seat reservation is performed only through the atomic RPC. Clients may read
-- pending invitations only through the existing owner/admin SELECT policy.
DROP POLICY IF EXISTS "admins_create_org_invitations" ON public.invitations;
DROP POLICY IF EXISTS "admins_update_org_invitations" ON public.invitations;
DROP POLICY IF EXISTS "admins_delete_org_invitations" ON public.invitations;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.invitations
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.invitations TO authenticated;

-- Serialize acceptance with invitation creation. Accepting an invitation moves
-- one reserved seat from pending to active; it must never add a second seat.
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
  v_active_members INTEGER;
  v_pending_invitations INTEGER;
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

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_invitation.organization_id::TEXT, 0)
  );

  SELECT om.role
    INTO v_existing_role
  FROM public.organization_members AS om
  WHERE om.organization_id = v_invitation.organization_id
    AND om.user_id = v_user_id;

  IF FOUND THEN
    -- Do not silently upgrade/downgrade an existing member's role via an invite.
    v_effective_role := v_existing_role;
  ELSE
    SELECT pg_catalog.count(*)::INTEGER
      INTO v_active_members
    FROM public.organization_members AS om
    WHERE om.organization_id = v_invitation.organization_id;

    SELECT pg_catalog.count(*)::INTEGER
      INTO v_pending_invitations
    FROM public.invitations AS i
    WHERE i.organization_id = v_invitation.organization_id
      AND i.accepted_at IS NULL
      AND i.expires_at > pg_catalog.now();

    IF v_active_members + v_pending_invitations > 4 THEN
      RAISE EXCEPTION 'team_capacity_exceeded' USING ERRCODE = '23514';
    END IF;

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

COMMIT;
