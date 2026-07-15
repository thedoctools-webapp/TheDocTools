
CREATE OR REPLACE FUNCTION public.get_public_profile(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _profile jsonb;
  _rep jsonb;
  _badges jsonb;
BEGIN
  SELECT jsonb_build_object(
    'id', p.id,
    'full_name', p.full_name,
    'avatar_url', p.avatar_url,
    'bio', p.bio,
    'created_at', p.created_at
  ) INTO _profile
  FROM public.profiles p
  WHERE p.id = _user_id;

  IF _profile IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'points', COALESCE(r.points, 0),
    'trust_level', COALESCE(r.trust_level, 0)
  ) INTO _rep
  FROM public.user_reputation r
  WHERE r.user_id = _user_id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'slug', b.slug,
    'name', b.name,
    'description', b.description,
    'icon', b.icon,
    'tier', b.tier,
    'awarded_at', ub.awarded_at
  ) ORDER BY ub.awarded_at DESC), '[]'::jsonb) INTO _badges
  FROM public.user_badges ub
  JOIN public.badges b ON b.id = ub.badge_id
  WHERE ub.user_id = _user_id;

  RETURN jsonb_build_object(
    'profile', _profile,
    'reputation', COALESCE(_rep, jsonb_build_object('points', 0, 'trust_level', 0)),
    'badges', _badges
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_profile(uuid) TO authenticated, anon;
