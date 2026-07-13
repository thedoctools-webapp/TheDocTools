
-- Notification preferences
CREATE TABLE public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('email','inapp','push')),
  category text NOT NULL CHECK (category IN ('transactional','marketing','digest','product','security')),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, channel, category)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_preferences TO authenticated;
GRANT ALL ON public.notification_preferences TO service_role;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "prefs own all" ON public.notification_preferences FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE TRIGGER trg_prefs_updated BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Dispatch jobs
CREATE TABLE public.notification_dispatch_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  template_slug text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('email','inapp','push')),
  recipient text NOT NULL,
  variables jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','sent','failed','skipped')),
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  scheduled_for timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_dispatch_pending ON public.notification_dispatch_jobs(scheduled_for) WHERE status = 'pending';
CREATE INDEX idx_dispatch_user ON public.notification_dispatch_jobs(user_id, created_at DESC);
GRANT ALL ON public.notification_dispatch_jobs TO service_role;
ALTER TABLE public.notification_dispatch_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "dispatch admin read" ON public.notification_dispatch_jobs FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'super_admin'::app_role));
CREATE TRIGGER trg_dispatch_updated BEFORE UPDATE ON public.notification_dispatch_jobs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Digest schedules
CREATE TABLE public.notification_digests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  frequency text NOT NULL DEFAULT 'weekly' CHECK (frequency IN ('daily','weekly','monthly','off')),
  next_send_at timestamptz,
  last_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_digests TO authenticated;
GRANT ALL ON public.notification_digests TO service_role;
ALTER TABLE public.notification_digests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "digest own all" ON public.notification_digests FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE TRIGGER trg_digests_updated BEFORE UPDATE ON public.notification_digests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Unsubscribe tokens
CREATE TABLE public.notification_unsubscribe_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token text UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(24), 'hex'),
  category text NOT NULL CHECK (category IN ('marketing','digest','product','all')),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '90 days'),
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_unsub_user ON public.notification_unsubscribe_tokens(user_id, created_at DESC);
GRANT SELECT ON public.notification_unsubscribe_tokens TO authenticated;
GRANT ALL ON public.notification_unsubscribe_tokens TO service_role;
ALTER TABLE public.notification_unsubscribe_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "unsub own read" ON public.notification_unsubscribe_tokens FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- RPC: consume an unsubscribe token (service_role from edge function)
CREATE OR REPLACE FUNCTION public.consume_unsubscribe_token(_token text)
RETURNS TABLE(user_id uuid, category text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.notification_unsubscribe_tokens;
BEGIN
  SELECT * INTO r FROM public.notification_unsubscribe_tokens
    WHERE token = _token AND used_at IS NULL AND expires_at > now()
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'token_invalid' USING ERRCODE = 'P0001'; END IF;
  UPDATE public.notification_unsubscribe_tokens SET used_at = now() WHERE id = r.id;
  IF r.category = 'all' THEN
    INSERT INTO public.notification_preferences (user_id, channel, category, enabled)
      SELECT r.user_id, 'email', c, false
      FROM unnest(ARRAY['marketing','digest','product']) AS c
      ON CONFLICT (user_id, channel, category) DO UPDATE SET enabled = false, updated_at = now();
  ELSE
    INSERT INTO public.notification_preferences (user_id, channel, category, enabled)
      VALUES (r.user_id, 'email', r.category, false)
      ON CONFLICT (user_id, channel, category) DO UPDATE SET enabled = false, updated_at = now();
  END IF;
  RETURN QUERY SELECT r.user_id, r.category;
END;
$$;
REVOKE ALL ON FUNCTION public.consume_unsubscribe_token(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_unsubscribe_token(text) TO service_role;
