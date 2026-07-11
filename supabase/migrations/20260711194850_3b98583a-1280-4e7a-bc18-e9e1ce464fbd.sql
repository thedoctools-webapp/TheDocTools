CREATE TABLE public.notification_dispatch_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name text NOT NULL,
  event_id uuid,
  user_id uuid NOT NULL,
  channel text NOT NULL CHECK (channel IN ('in_app','email','digest')),
  payload jsonb NOT NULL,
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending',
  attempts int NOT NULL DEFAULT 0,
  last_error text,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.notification_dispatch_jobs TO authenticated;
GRANT ALL ON public.notification_dispatch_jobs TO service_role;
ALTER TABLE public.notification_dispatch_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notification_dispatch_jobs owner read" ON public.notification_dispatch_jobs FOR SELECT TO authenticated
  USING (user_id = auth.uid()
    OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX notification_dispatch_jobs_pending_idx ON public.notification_dispatch_jobs(scheduled_at) WHERE status = 'pending';
CREATE INDEX notification_dispatch_jobs_user_idx ON public.notification_dispatch_jobs(user_id, created_at DESC);

CREATE TABLE public.notification_digests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  cadence text NOT NULL CHECK (cadence IN ('daily','weekly')),
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, cadence, window_start)
);
GRANT SELECT ON public.notification_digests TO authenticated;
GRANT ALL ON public.notification_digests TO service_role;
ALTER TABLE public.notification_digests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notification_digests owner read" ON public.notification_digests FOR SELECT TO authenticated
  USING (user_id = auth.uid()
    OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX notification_digests_user_cadence_idx ON public.notification_digests(user_id, cadence, window_start DESC);

CREATE TABLE public.notification_unsubscribe_tokens (
  token text PRIMARY KEY,
  user_id uuid NOT NULL,
  scope text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz
);
GRANT SELECT, UPDATE ON public.notification_unsubscribe_tokens TO authenticated;
GRANT ALL ON public.notification_unsubscribe_tokens TO service_role;
ALTER TABLE public.notification_unsubscribe_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notification_unsubscribe_tokens owner read" ON public.notification_unsubscribe_tokens FOR SELECT TO authenticated
  USING (user_id = auth.uid()
    OR public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin'));
CREATE INDEX notification_unsubscribe_tokens_user_idx ON public.notification_unsubscribe_tokens(user_id);