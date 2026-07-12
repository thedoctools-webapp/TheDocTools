
-- 1) notifications: partial index for unread queries + bulk helpers
CREATE INDEX IF NOT EXISTS notifications_user_unread_idx
  ON public.notifications (user_id, created_at DESC)
  WHERE read_at IS NULL;

CREATE OR REPLACE FUNCTION public.unread_notification_count()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(count(*), 0)::int
  FROM public.notifications
  WHERE user_id = auth.uid() AND read_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.mark_notification_read(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  UPDATE public.notifications
     SET read_at = now()
   WHERE id = _id AND user_id = auth.uid() AND read_at IS NULL;
END $$;

CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE affected int;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  UPDATE public.notifications
     SET read_at = now()
   WHERE user_id = auth.uid() AND read_at IS NULL;
  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END $$;

-- 2) notification_preferences: constrain digest_frequency
ALTER TABLE public.notification_preferences
  DROP CONSTRAINT IF EXISTS notification_preferences_digest_frequency_check;
ALTER TABLE public.notification_preferences
  ADD CONSTRAINT notification_preferences_digest_frequency_check
  CHECK (digest_frequency IN ('off','daily','weekly','monthly'));

-- 3) notification_digests: constrain cadence
ALTER TABLE public.notification_digests
  DROP CONSTRAINT IF EXISTS notification_digests_cadence_check;
ALTER TABLE public.notification_digests
  ADD CONSTRAINT notification_digests_cadence_check
  CHECK (cadence IN ('daily','weekly','monthly'));

-- 4) notification_unsubscribe_tokens: constrain scope + expiry + consumer
ALTER TABLE public.notification_unsubscribe_tokens
  ADD COLUMN IF NOT EXISTS expires_at timestamptz NOT NULL DEFAULT (now() + interval '365 days');

ALTER TABLE public.notification_unsubscribe_tokens
  DROP CONSTRAINT IF EXISTS notification_unsubscribe_tokens_scope_check;
ALTER TABLE public.notification_unsubscribe_tokens
  ADD CONSTRAINT notification_unsubscribe_tokens_scope_check
  CHECK (scope IN ('all','marketing','digest','product'));

CREATE OR REPLACE FUNCTION public.consume_unsubscribe_token(_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _row public.notification_unsubscribe_tokens%ROWTYPE;
BEGIN
  SELECT * INTO _row FROM public.notification_unsubscribe_tokens
   WHERE token = _token FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_token');
  END IF;
  IF _row.used_at IS NOT NULL THEN
    RETURN jsonb_build_object('ok', true, 'status', 'already_used', 'scope', _row.scope);
  END IF;
  IF _row.expires_at < now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'expired');
  END IF;

  UPDATE public.notification_unsubscribe_tokens
     SET used_at = now()
   WHERE token = _token;

  INSERT INTO public.notification_preferences (user_id)
  VALUES (_row.user_id)
  ON CONFLICT (user_id) DO NOTHING;

  IF _row.scope = 'all' THEN
    UPDATE public.notification_preferences
       SET email_enabled = false, push_enabled = false, marketing_enabled = false,
           digest_frequency = 'off', updated_at = now()
     WHERE user_id = _row.user_id;
  ELSIF _row.scope = 'marketing' THEN
    UPDATE public.notification_preferences
       SET marketing_enabled = false, updated_at = now()
     WHERE user_id = _row.user_id;
  ELSIF _row.scope = 'digest' THEN
    UPDATE public.notification_preferences
       SET digest_frequency = 'off', updated_at = now()
     WHERE user_id = _row.user_id;
  ELSIF _row.scope = 'product' THEN
    UPDATE public.notification_preferences
       SET email_enabled = false, push_enabled = false, updated_at = now()
     WHERE user_id = _row.user_id;
  END IF;

  RETURN jsonb_build_object('ok', true, 'status', 'unsubscribed', 'scope', _row.scope);
END $$;
