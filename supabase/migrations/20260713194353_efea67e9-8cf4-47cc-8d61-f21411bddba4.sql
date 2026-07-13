CREATE TABLE IF NOT EXISTS public.event_catalog (
  event_name    text        NOT NULL,
  version       integer     NOT NULL DEFAULT 1,
  status        text        NOT NULL DEFAULT 'active' CHECK (status IN ('active','deprecated','retired')),
  description   text,
  schema        jsonb       NOT NULL DEFAULT '{}'::jsonb,
  producer      text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_name, version)
);

GRANT SELECT ON public.event_catalog TO authenticated;
GRANT ALL    ON public.event_catalog TO service_role;

ALTER TABLE public.event_catalog ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS event_catalog_read ON public.event_catalog;
CREATE POLICY event_catalog_read ON public.event_catalog
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS event_catalog_admin_write ON public.event_catalog;
CREATE POLICY event_catalog_admin_write ON public.event_catalog
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.event_catalog (event_name, version, description, producer, schema) VALUES
  ('tool.run.completed',     1, 'A tool run finished successfully.',                   'rest-v1',                '{"type":"object","required":["tool_id","user_id"]}'::jsonb),
  ('ai.run.completed',       1, 'An AI run resolved (success or error).',              'ai-run',                 '{"type":"object","required":["run_id","status"]}'::jsonb),
  ('workspace.member.added', 1, 'A member was added to a workspace.',                  'rest-v1',                '{"type":"object","required":["workspace_id","user_id"]}'::jsonb),
  ('webhook.delivered',      1, 'A webhook delivery attempt succeeded (2xx).',         'webhook-delivery-pump',  '{"type":"object","required":["webhook_id","event"]}'::jsonb),
  ('webhook.failed',         1, 'A webhook delivery attempt failed (non-2xx / net).',  'webhook-delivery-pump',  '{"type":"object","required":["webhook_id","event","attempts"]}'::jsonb)
ON CONFLICT (event_name, version) DO NOTHING;

ALTER TABLE public.outbox_events
  ADD COLUMN IF NOT EXISTS schema_version integer NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS outbox_events_topic_version_idx
  ON public.outbox_events(topic, schema_version);

CREATE OR REPLACE VIEW public.dead_letter_events AS
  SELECT 'outbox'::text AS source, id::text AS id, topic AS name,
         schema_version AS version, attempts, max_attempts, last_error,
         created_at, updated_at AS last_failed_at
    FROM public.outbox_events WHERE status = 'dead'
  UNION ALL
  SELECT 'webhook'::text AS source, id::text AS id, event AS name,
         NULL::integer AS version, attempts, max_attempts, last_error,
         created_at, COALESCE(delivered_at, next_retry_at, created_at) AS last_failed_at
    FROM public.webhook_deliveries WHERE status = 'dead_letter';

GRANT SELECT ON public.dead_letter_events TO authenticated;

CREATE OR REPLACE FUNCTION public.redrive_outbox_event(_id uuid)
RETURNS public.outbox_events
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_row public.outbox_events%ROWTYPE;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE public.outbox_events
     SET status='pending', attempts=0, next_attempt_at=now(), last_error=NULL, updated_at=now()
   WHERE id=_id AND status='dead'
  RETURNING * INTO v_row;
  IF v_row.id IS NULL THEN RAISE EXCEPTION 'event % not found or not dead', _id; END IF;
  RETURN v_row;
END;
$$;

REVOKE ALL    ON FUNCTION public.redrive_outbox_event(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redrive_outbox_event(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.redrive_webhook_delivery(_id uuid)
RETURNS public.webhook_deliveries
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_row public.webhook_deliveries%ROWTYPE;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  UPDATE public.webhook_deliveries
     SET status='pending', attempts=0, next_retry_at=now(), last_error=NULL
   WHERE id=_id AND status='dead_letter'
  RETURNING * INTO v_row;
  IF v_row.id IS NULL THEN RAISE EXCEPTION 'delivery % not found or not dead_letter', _id; END IF;
  RETURN v_row;
END;
$$;

REVOKE ALL    ON FUNCTION public.redrive_webhook_delivery(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redrive_webhook_delivery(uuid) TO authenticated, service_role;