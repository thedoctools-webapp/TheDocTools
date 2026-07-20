
CREATE TABLE public.oauth_app_usage_daily (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  app_id uuid NOT NULL REFERENCES public.oauth_apps(id) ON DELETE CASCADE,
  day date NOT NULL,
  authorizations integer NOT NULL DEFAULT 0,
  token_exchanges integer NOT NULL DEFAULT 0,
  api_calls integer NOT NULL DEFAULT 0,
  errors integer NOT NULL DEFAULT 0,
  active_users integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(app_id, day)
);

GRANT SELECT ON public.oauth_app_usage_daily TO authenticated;
GRANT ALL ON public.oauth_app_usage_daily TO service_role;

ALTER TABLE public.oauth_app_usage_daily ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can view their app usage"
  ON public.oauth_app_usage_daily FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.oauth_apps a WHERE a.id = app_id AND a.owner_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Service role manages usage"
  ON public.oauth_app_usage_daily FOR ALL
  TO service_role USING (true) WITH CHECK (true);

CREATE INDEX idx_oauth_usage_app_day ON public.oauth_app_usage_daily(app_id, day DESC);

CREATE TRIGGER update_oauth_usage_updated_at
  BEFORE UPDATE ON public.oauth_app_usage_daily
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Increment RPC used by future OAuth authorize/token endpoints
CREATE OR REPLACE FUNCTION public.record_oauth_app_usage(
  _app_id uuid,
  _authorizations integer DEFAULT 0,
  _token_exchanges integer DEFAULT 0,
  _api_calls integer DEFAULT 0,
  _errors integer DEFAULT 0
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.oauth_app_usage_daily (app_id, day, authorizations, token_exchanges, api_calls, errors)
  VALUES (_app_id, CURRENT_DATE, _authorizations, _token_exchanges, _api_calls, _errors)
  ON CONFLICT (app_id, day) DO UPDATE
    SET authorizations = oauth_app_usage_daily.authorizations + EXCLUDED.authorizations,
        token_exchanges = oauth_app_usage_daily.token_exchanges + EXCLUDED.token_exchanges,
        api_calls = oauth_app_usage_daily.api_calls + EXCLUDED.api_calls,
        errors = oauth_app_usage_daily.errors + EXCLUDED.errors,
        updated_at = now();
END;
$$;
