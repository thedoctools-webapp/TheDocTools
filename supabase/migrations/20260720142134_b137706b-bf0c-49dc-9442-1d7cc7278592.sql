
CREATE TABLE IF NOT EXISTS public.oauth_refresh_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  app_id uuid NOT NULL REFERENCES public.oauth_apps(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scopes text[] NOT NULL DEFAULT '{}',
  access_token_id uuid REFERENCES public.oauth_access_tokens(id) ON DELETE SET NULL,
  parent_id uuid REFERENCES public.oauth_refresh_tokens(id) ON DELETE SET NULL,
  rotated_at timestamptz,
  revoked_at timestamptz,
  reuse_detected_at timestamptz,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.oauth_refresh_tokens TO service_role;

ALTER TABLE public.oauth_refresh_tokens ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS oauth_refresh_tokens_user_idx ON public.oauth_refresh_tokens(user_id, app_id);
CREATE INDEX IF NOT EXISTS oauth_refresh_tokens_app_idx ON public.oauth_refresh_tokens(app_id);
