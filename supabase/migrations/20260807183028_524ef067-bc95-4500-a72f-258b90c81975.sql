
CREATE UNIQUE INDEX IF NOT EXISTS mon_telemetry_volume_key
  ON public.mon_telemetry_volume(day, signal, service_slug, environment);

CREATE OR REPLACE FUNCTION public.mon_bump_telemetry_volume(
  _day date,
  _signal text,
  _service_slug text,
  _environment text,
  _event_count integer,
  _bytes bigint
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.mon_telemetry_volume (day, signal, service_slug, environment, event_count, bytes)
  VALUES (_day, _signal, _service_slug, _environment, _event_count, _bytes)
  ON CONFLICT (day, signal, service_slug, environment)
  DO UPDATE SET
    event_count = public.mon_telemetry_volume.event_count + EXCLUDED.event_count,
    bytes = public.mon_telemetry_volume.bytes + EXCLUDED.bytes,
    updated_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.mon_bump_telemetry_volume(date, text, text, text, integer, bigint) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mon_bump_telemetry_volume(date, text, text, text, integer, bigint) TO service_role;
