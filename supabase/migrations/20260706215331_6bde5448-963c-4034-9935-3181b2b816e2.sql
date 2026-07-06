
-- 1. idempotency_keys
CREATE TABLE IF NOT EXISTS public.idempotency_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL,
  scope TEXT NOT NULL,
  user_id UUID,
  request_hash TEXT,
  response JSONB,
  status TEXT NOT NULL DEFAULT 'in_flight',
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (scope, key)
);

CREATE INDEX IF NOT EXISTS idx_idempotency_keys_expires ON public.idempotency_keys(expires_at);
CREATE INDEX IF NOT EXISTS idx_idempotency_keys_user ON public.idempotency_keys(user_id);

GRANT SELECT ON public.idempotency_keys TO authenticated;
GRANT ALL ON public.idempotency_keys TO service_role;

ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners view their idempotency keys"
  ON public.idempotency_keys FOR SELECT TO authenticated
  USING (user_id = auth.uid()
      OR public.has_role(auth.uid(), 'admin'::app_role)
      OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE TRIGGER update_idempotency_keys_updated_at
  BEFORE UPDATE ON public.idempotency_keys
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. claim_idempotency_key
CREATE OR REPLACE FUNCTION public.claim_idempotency_key(
  _key TEXT,
  _scope TEXT,
  _request_hash TEXT DEFAULT NULL,
  _ttl_seconds INTEGER DEFAULT 86400,
  _user_id UUID DEFAULT NULL
) RETURNS TABLE(claimed BOOLEAN, status TEXT, response JSONB)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  existing public.idempotency_keys%ROWTYPE;
BEGIN
  SELECT * INTO existing
  FROM public.idempotency_keys
  WHERE scope = _scope AND key = _key
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.idempotency_keys (key, scope, user_id, request_hash, expires_at)
    VALUES (_key, _scope, _user_id, _request_hash, now() + make_interval(secs => _ttl_seconds));
    RETURN QUERY SELECT true::BOOLEAN, 'in_flight'::TEXT, NULL::JSONB;
    RETURN;
  END IF;

  -- Expired entry: reclaim
  IF existing.expires_at < now() THEN
    UPDATE public.idempotency_keys
       SET status = 'in_flight',
           request_hash = _request_hash,
           response = NULL,
           user_id = _user_id,
           expires_at = now() + make_interval(secs => _ttl_seconds),
           updated_at = now()
     WHERE id = existing.id;
    RETURN QUERY SELECT true::BOOLEAN, 'in_flight'::TEXT, NULL::JSONB;
    RETURN;
  END IF;

  -- Conflict on request payload
  IF _request_hash IS NOT NULL AND existing.request_hash IS NOT NULL
     AND existing.request_hash <> _request_hash THEN
    RETURN QUERY SELECT false::BOOLEAN, 'conflict'::TEXT, NULL::JSONB;
    RETURN;
  END IF;

  RETURN QUERY SELECT false::BOOLEAN, existing.status, existing.response;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_idempotency_key(TEXT, TEXT, TEXT, INTEGER, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_idempotency_key(TEXT, TEXT, TEXT, INTEGER, UUID) TO service_role;

-- 3. complete_idempotency_key
CREATE OR REPLACE FUNCTION public.complete_idempotency_key(
  _key TEXT,
  _scope TEXT,
  _response JSONB,
  _status TEXT DEFAULT 'completed'
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.idempotency_keys
     SET response = _response,
         status = _status,
         updated_at = now()
   WHERE scope = _scope AND key = _key;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_idempotency_key(TEXT, TEXT, JSONB, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_idempotency_key(TEXT, TEXT, JSONB, TEXT) TO service_role;

-- 4. service_events append-only
CREATE TABLE IF NOT EXISTS public.service_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name TEXT NOT NULL,
  aggregate_type TEXT,
  aggregate_id TEXT,
  actor_id UUID,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_service_events_name_created ON public.service_events(event_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_events_aggregate ON public.service_events(aggregate_type, aggregate_id);
CREATE INDEX IF NOT EXISTS idx_service_events_actor ON public.service_events(actor_id);

GRANT SELECT ON public.service_events TO authenticated;
GRANT ALL ON public.service_events TO service_role;

ALTER TABLE public.service_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view service events"
  ON public.service_events FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

-- 5. emit_service_event: appends event + enqueues outbox for downstream fanout
CREATE OR REPLACE FUNCTION public.emit_service_event(
  _event_name TEXT,
  _aggregate_type TEXT DEFAULT NULL,
  _aggregate_id TEXT DEFAULT NULL,
  _payload JSONB DEFAULT '{}'::jsonb,
  _actor_id UUID DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _id UUID;
BEGIN
  INSERT INTO public.service_events (event_name, aggregate_type, aggregate_id, actor_id, payload)
  VALUES (_event_name, _aggregate_type, _aggregate_id, COALESCE(_actor_id, auth.uid()), COALESCE(_payload, '{}'::jsonb))
  RETURNING id INTO _id;

  PERFORM public.enqueue_outbox(
    _event_name,
    jsonb_build_object(
      'event_id', _id,
      'event_name', _event_name,
      'aggregate_type', _aggregate_type,
      'aggregate_id', _aggregate_id,
      'actor_id', COALESCE(_actor_id, auth.uid()),
      'payload', COALESCE(_payload, '{}'::jsonb)
    ),
    _aggregate_type,
    _aggregate_id
  );

  RETURN _id;
END;
$$;

REVOKE ALL ON FUNCTION public.emit_service_event(TEXT, TEXT, TEXT, JSONB, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.emit_service_event(TEXT, TEXT, TEXT, JSONB, UUID) TO service_role;
