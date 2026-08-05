-- 1. MCP servers: secret auth_token must not be readable by all authenticated users
DROP POLICY IF EXISTS "Active servers visible to authenticated" ON public.ai_mcp_servers;

-- 2. OAuth device codes: scope reads to the approving user
DROP POLICY IF EXISTS "users view own pending device codes" ON public.oauth_device_codes;
CREATE POLICY "users view own approved device codes"
ON public.oauth_device_codes
FOR SELECT
TO authenticated
USING (approved_user_id = auth.uid());

-- 3. WebAuthn challenges: drop the NULL-user escape hatch (service role handles unbound challenges)
DROP POLICY IF EXISTS "Users manage own challenges" ON public.webauthn_challenges;
CREATE POLICY "Users manage own challenges"
ON public.webauthn_challenges
FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);