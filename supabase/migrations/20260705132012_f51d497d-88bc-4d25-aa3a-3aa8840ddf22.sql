
-- Safe credit adjustment used by the ai-run edge function
CREATE OR REPLACE FUNCTION public.increment_ai_credits(_user_id uuid, _delta integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.ai_credits (user_id, balance, lifetime)
  VALUES (_user_id, GREATEST(0, _delta), GREATEST(0, _delta))
  ON CONFLICT (user_id) DO UPDATE
    SET balance = GREATEST(0, public.ai_credits.balance + _delta),
        lifetime = public.ai_credits.lifetime + GREATEST(0, _delta),
        updated_at = now();
END;
$$;

-- Schedule rollups if pg_cron is installed (safe no-op otherwise)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('rollup_events_daily') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname='rollup_events_daily');
    PERFORM cron.unschedule('rollup_page_views_daily') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname='rollup_page_views_daily');
    PERFORM cron.schedule('rollup_events_daily', '*/5 * * * *', $c$SELECT public.rollup_events_daily();$c$);
    PERFORM cron.schedule('rollup_page_views_daily', '*/5 * * * *', $c$SELECT public.rollup_page_views_daily();$c$);
  END IF;
END $$;
