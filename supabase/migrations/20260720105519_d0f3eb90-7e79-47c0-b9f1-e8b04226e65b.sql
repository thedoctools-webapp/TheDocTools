CREATE OR REPLACE FUNCTION public.get_community_leaderboard(_limit int DEFAULT 50)
RETURNS TABLE(
  user_id uuid,
  full_name text,
  avatar_url text,
  points int,
  trust_level int,
  badge_count int,
  rank int
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.user_id,
    p.full_name,
    p.avatar_url,
    r.points,
    r.trust_level,
    COALESCE((SELECT COUNT(*)::int FROM public.user_badges ub WHERE ub.user_id = r.user_id), 0) AS badge_count,
    (RANK() OVER (ORDER BY r.points DESC, r.updated_at ASC))::int AS rank
  FROM public.user_reputation r
  LEFT JOIN public.profiles p ON p.id = r.user_id
  WHERE r.points > 0
  ORDER BY r.points DESC, r.updated_at ASC
  LIMIT GREATEST(1, LEAST(_limit, 200));
$$;

REVOKE ALL ON FUNCTION public.get_community_leaderboard(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_community_leaderboard(int) TO anon, authenticated;