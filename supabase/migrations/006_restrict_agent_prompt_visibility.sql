-- MAGIXA AI — restrict agent definitions and system prompts to owners/admins
-- Apply after migrations 001–005.
BEGIN;

-- Migration 001 exposed every agent row (including system_prompt and
-- allowed_tools) to every organization member. Keep the existing
-- admin_manage_agents FOR ALL policy as the only direct access policy.
DROP POLICY IF EXISTS "members_see_agents" ON public.agents;

COMMIT;
