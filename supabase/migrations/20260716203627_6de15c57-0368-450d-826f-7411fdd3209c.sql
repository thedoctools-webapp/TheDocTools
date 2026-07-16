
CREATE UNIQUE INDEX IF NOT EXISTS notifications_dedupe_key_uniq
  ON public.notifications (user_id, type, ((payload->>'dedupe_key')))
  WHERE payload ? 'dedupe_key';
