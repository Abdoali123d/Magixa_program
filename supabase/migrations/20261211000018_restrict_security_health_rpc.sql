-- Security posture metadata is only for signed-in team members, never anonymous callers.
REVOKE EXECUTE ON FUNCTION public.get_security_health() FROM anon;
