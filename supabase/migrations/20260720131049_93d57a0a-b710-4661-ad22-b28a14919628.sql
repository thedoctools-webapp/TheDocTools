
CREATE TABLE public.oauth_authorization_codes (
  code TEXT PRIMARY KEY,
  app_id UUID NOT NULL REFERENCES public.oauth_apps(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  redirect_uri TEXT NOT NULL,
  scopes TEXT[] NOT NULL DEFAULT '{}',
  code_challenge TEXT,
  code_challenge_method TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.oauth_authorization_codes TO service_role;
ALTER TABLE public.oauth_authorization_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service role only codes" ON public.oauth_authorization_codes FOR ALL USING (false) WITH CHECK (false);

CREATE TABLE public.oauth_access_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT NOT NULL UNIQUE,
  app_id UUID NOT NULL REFERENCES public.oauth_apps(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scopes TEXT[] NOT NULL DEFAULT '{}',
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ
);
CREATE INDEX ON public.oauth_access_tokens(app_id, user_id);
GRANT SELECT ON public.oauth_access_tokens TO authenticated;
GRANT ALL ON public.oauth_access_tokens TO service_role;
ALTER TABLE public.oauth_access_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users can view their tokens" ON public.oauth_access_tokens FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.oauth_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  app_id UUID NOT NULL REFERENCES public.oauth_apps(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scopes TEXT[] NOT NULL DEFAULT '{}',
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (app_id, user_id)
);
GRANT SELECT, UPDATE ON public.oauth_grants TO authenticated;
GRANT ALL ON public.oauth_grants TO service_role;
ALTER TABLE public.oauth_grants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users read own grants" ON public.oauth_grants FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "users revoke own grants" ON public.oauth_grants FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$
LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_oauth_grants_updated_at BEFORE UPDATE ON public.oauth_grants
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
