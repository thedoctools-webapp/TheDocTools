
-- Seed reputation-tier badges
INSERT INTO public.badges (slug, name, description, icon, tier) VALUES
  ('rep-bronze',   'Contributor',      'Earned 50 reputation points',    '🥉', 'bronze'),
  ('rep-silver',   'Trusted Member',   'Earned 250 reputation points',   '🥈', 'silver'),
  ('rep-gold',     'Community Leader', 'Earned 1,000 reputation points', '🥇', 'gold'),
  ('rep-platinum', 'Legend',           'Earned 5,000 reputation points', '💎', 'platinum')
ON CONFLICT (slug) DO NOTHING;

-- Auto-award tier badges when reputation crosses thresholds
CREATE OR REPLACE FUNCTION public.award_reputation_badges()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  thresholds CONSTANT jsonb := '[
    {"slug":"rep-bronze","points":50},
    {"slug":"rep-silver","points":250},
    {"slug":"rep-gold","points":1000},
    {"slug":"rep-platinum","points":5000}
  ]'::jsonb;
  t jsonb;
  bid uuid;
BEGIN
  FOR t IN SELECT * FROM jsonb_array_elements(thresholds) LOOP
    IF NEW.points >= (t->>'points')::int THEN
      SELECT id INTO bid FROM public.badges WHERE slug = t->>'slug';
      IF bid IS NOT NULL THEN
        INSERT INTO public.user_badges (user_id, badge_id)
        VALUES (NEW.user_id, bid)
        ON CONFLICT (user_id, badge_id) DO NOTHING;
      END IF;
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_award_reputation_badges ON public.user_reputation;
CREATE TRIGGER trg_award_reputation_badges
AFTER INSERT OR UPDATE OF points ON public.user_reputation
FOR EACH ROW EXECUTE FUNCTION public.award_reputation_badges();

-- Backfill for existing users
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT user_id, points FROM public.user_reputation LOOP
    UPDATE public.user_reputation SET points = r.points WHERE user_id = r.user_id;
  END LOOP;
END $$;
