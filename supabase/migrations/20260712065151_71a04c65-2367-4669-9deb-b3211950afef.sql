-- =========================================================
-- API Platform Hardening
-- =========================================================

-- 1) Central API key verifier
CREATE OR REPLACE FUNCTION public.verify_api_key(_key_hash text)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  scopes text[],
  rate_limit_per_min integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_row public.api_keys%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.api_keys WHERE key_hash = _key_hash;
  IF NOT FOUND THEN RETURN; END IF;
  IF v_row.revoked_at IS NOT NULL THEN RETURN; END IF;
  IF v_row.expires_at IS NOT NULL AND v_row.expires_at < now() THEN RETURN; END IF;

  UPDATE public.api_keys SET last_used_at = now() WHERE id = v_row.id;

  RETURN QUERY SELECT v_row.id, v_row.user_id, v_row.scopes, v_row.rate_limit_per_min;
END $fn$;

-- 2) Scope check helper
CREATE OR REPLACE FUNCTION public.has_api_scope(_key_id uuid, _slug text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM public.api_keys k
    WHERE k.id = _key_id
      AND k.revoked_at IS NULL
      AND (k.expires_at IS NULL OR k.expires_at > now())
      AND _slug = ANY (k.scopes)
  )
$fn$;

-- 3) webhook_deliveries: terminal state + backoff metadata
ALTER TABLE public.webhook_deliveries
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS max_attempts integer NOT NULL DEFAULT 8,
  ADD COLUMN IF NOT EXISTS last_error text;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'webhook_deliveries_status_check'
  ) THEN
    ALTER TABLE public.webhook_deliveries
      ADD CONSTRAINT webhook_deliveries_status_check
      CHECK (status IN ('pending','in_flight','success','failed','dead_letter'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS webhook_deliveries_status_next_retry_idx
  ON public.webhook_deliveries (status, next_retry_at)
  WHERE status IN ('pending','in_flight');

-- 4) Worker-safe claim
CREATE OR REPLACE FUNCTION public.claim_webhook_delivery_batch(_limit integer DEFAULT 25)
RETURNS SETOF public.webhook_deliveries
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  RETURN QUERY
  WITH claimed AS (
    SELECT d.id
      FROM public.webhook_deliveries d
     WHERE d.status = 'pending'
       AND (d.next_retry_at IS NULL OR d.next_retry_at <= now())
     ORDER BY COALESCE(d.next_retry_at, d.created_at)
     FOR UPDATE SKIP LOCKED
     LIMIT _limit
  )
  UPDATE public.webhook_deliveries e
     SET status   = 'in_flight',
         attempts = e.attempts + 1
    FROM claimed
   WHERE e.id = claimed.id
  RETURNING e.*;
END $fn$;

-- 5) Success / failure markers
CREATE OR REPLACE FUNCTION public.mark_webhook_delivery_success(
  _id uuid, _response_status integer, _response_body text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  UPDATE public.webhook_deliveries
     SET status          = 'success',
         response_status = _response_status,
         response_body   = LEFT(COALESCE(_response_body,''), 8192),
         delivered_at    = now(),
         last_error      = NULL
   WHERE id = _id;
END $fn$;

CREATE OR REPLACE FUNCTION public.mark_webhook_delivery_failed(
  _id uuid, _error text, _response_status integer DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_attempts integer;
  v_max integer;
BEGIN
  SELECT attempts, max_attempts INTO v_attempts, v_max
    FROM public.webhook_deliveries WHERE id = _id;

  IF v_attempts >= v_max THEN
    UPDATE public.webhook_deliveries
       SET status          = 'dead_letter',
           response_status = _response_status,
           last_error      = LEFT(COALESCE(_error,''), 2048)
     WHERE id = _id;
  ELSE
    UPDATE public.webhook_deliveries
       SET status          = 'pending',
           response_status = _response_status,
           last_error      = LEFT(COALESCE(_error,''), 2048),
           next_retry_at   = now() + make_interval(secs => LEAST(3600, POWER(2, v_attempts)::int * 30))
     WHERE id = _id;
  END IF;
END $fn$;

-- 6) openapi_specs: single-current guarantee + immutability
CREATE UNIQUE INDEX IF NOT EXISTS openapi_specs_single_current_idx
  ON public.openapi_specs ((true)) WHERE is_current;

CREATE OR REPLACE FUNCTION public.enforce_openapi_spec_immutability()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $fn$
BEGIN
  IF OLD.is_current = true
     AND NEW.is_current = true
     AND (NEW.spec IS DISTINCT FROM OLD.spec OR NEW.version IS DISTINCT FROM OLD.version) THEN
    RAISE EXCEPTION 'current OpenAPI spec is immutable; toggle is_current off before editing'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $fn$;

DROP TRIGGER IF EXISTS trg_enforce_openapi_spec_immutability ON public.openapi_specs;
CREATE TRIGGER trg_enforce_openapi_spec_immutability
  BEFORE UPDATE ON public.openapi_specs
  FOR EACH ROW EXECUTE FUNCTION public.enforce_openapi_spec_immutability();

-- 7) Per-key analytics index
CREATE INDEX IF NOT EXISTS api_request_logs_api_key_created_at_idx
  ON public.api_request_logs (api_key_id, created_at DESC)
  WHERE api_key_id IS NOT NULL;
