CREATE TABLE IF NOT EXISTS public.ai_response_cache (
  cache_key TEXT PRIMARY KEY,
  tool_slug TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_slug TEXT,
  prompt_version INT,
  output JSONB NOT NULL,
  tokens_in INT,
  tokens_out INT,
  hit_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_hit_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '24 hours')
);
CREATE INDEX IF NOT EXISTS ai_response_cache_expires_idx ON public.ai_response_cache(expires_at);
CREATE INDEX IF NOT EXISTS ai_response_cache_tool_idx ON public.ai_response_cache(tool_slug);
GRANT ALL ON public.ai_response_cache TO service_role;
ALTER TABLE public.ai_response_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_only_cache" ON public.ai_response_cache FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.ai_moderation_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  tool_slug TEXT,
  reason TEXT NOT NULL,
  matched_rule TEXT,
  sample TEXT,
  severity TEXT NOT NULL DEFAULT 'block',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_moderation_events_user_idx ON public.ai_moderation_events(user_id, created_at DESC);
GRANT SELECT ON public.ai_moderation_events TO authenticated;
GRANT ALL ON public.ai_moderation_events TO service_role;
ALTER TABLE public.ai_moderation_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_reads_own_moderation" ON public.ai_moderation_events FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "admin_reads_all_moderation" ON public.ai_moderation_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));