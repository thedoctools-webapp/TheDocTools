
-- Wave AW: OAuth JWKS signing keys with rotation
CREATE TABLE public.oauth_signing_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kid TEXT NOT NULL UNIQUE,
  alg TEXT NOT NULL CHECK (alg IN ('ES256','RS256')),
  public_jwk JSONB NOT NULL,
  private_key_pem TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','retired','pending')),
  activated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  retired_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID
);
GRANT SELECT ON public.oauth_signing_keys TO authenticated;
GRANT ALL ON public.oauth_signing_keys TO service_role;
ALTER TABLE public.oauth_signing_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins view signing keys"
  ON public.oauth_signing_keys FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_oauth_signing_keys_active ON public.oauth_signing_keys(status) WHERE status = 'active';

-- Wave AX: Device authorization grant (RFC 8628)
CREATE TABLE public.oauth_device_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_code TEXT NOT NULL UNIQUE,
  user_code TEXT NOT NULL UNIQUE,
  app_id UUID NOT NULL REFERENCES public.oauth_apps(id) ON DELETE CASCADE,
  scopes TEXT[] NOT NULL DEFAULT '{}',
  interval_seconds INTEGER NOT NULL DEFAULT 5,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','denied','expired','consumed')),
  approved_user_id UUID,
  last_polled_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.oauth_device_codes TO authenticated;
GRANT ALL ON public.oauth_device_codes TO service_role;
ALTER TABLE public.oauth_device_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users view own pending device codes"
  ON public.oauth_device_codes FOR SELECT
  TO authenticated
  USING (true);
CREATE INDEX idx_oauth_device_codes_user_code ON public.oauth_device_codes(user_code);
CREATE INDEX idx_oauth_device_codes_status ON public.oauth_device_codes(status, expires_at);

-- Wave AX: Pushed Authorization Requests (RFC 9126)
CREATE TABLE public.oauth_par_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_uri TEXT NOT NULL UNIQUE,
  app_id UUID NOT NULL REFERENCES public.oauth_apps(id) ON DELETE CASCADE,
  params JSONB NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.oauth_par_requests TO service_role;
ALTER TABLE public.oauth_par_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_oauth_par_requests_uri ON public.oauth_par_requests(request_uri);

-- Wave AX: DPoP sender-constrained tokens (RFC 9449)
ALTER TABLE public.oauth_access_tokens
  ADD COLUMN IF NOT EXISTS dpop_jkt TEXT,
  ADD COLUMN IF NOT EXISTS token_binding_kid TEXT;

CREATE TABLE public.oauth_dpop_nonces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jti TEXT NOT NULL UNIQUE,
  jkt TEXT NOT NULL,
  seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
GRANT ALL ON public.oauth_dpop_nonces TO service_role;
ALTER TABLE public.oauth_dpop_nonces ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_oauth_dpop_nonces_expiry ON public.oauth_dpop_nonces(expires_at);
