-- Backend-only writers
REVOKE ALL ON FUNCTION public.execution_cache_put(text, text, text, text, text, uuid, jsonb, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execution_cache_put(text, text, text, text, text, uuid, jsonb, text, integer) TO service_role;
REVOKE ALL ON FUNCTION public.record_oauth_app_usage(uuid, integer, integer, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_oauth_app_usage(uuid, integer, integer, integer, integer) TO service_role;

-- Search health summary: role-checked wrapper
ALTER FUNCTION public.seo_health_snapshot() RENAME TO seo_health_snapshot_unchecked;
REVOKE ALL ON FUNCTION public.seo_health_snapshot_unchecked() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.seo_health_snapshot_unchecked() TO service_role;

CREATE FUNCTION public.seo_health_snapshot()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF coalesce(auth.role(), 'service_role') <> 'service_role' AND NOT public.seo_is_editor() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN public.seo_health_snapshot_unchecked();
END;
$$;
REVOKE ALL ON FUNCTION public.seo_health_snapshot() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seo_health_snapshot() TO authenticated, service_role;

-- Marketplace listings: only staff publish, reject or feature
CREATE OR REPLACE FUNCTION public.enforce_listing_moderation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF coalesce(auth.role(), 'service_role') = 'service_role'
     OR public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
     OR public.has_role(auth.uid(), 'moderator'::public.app_role) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.is_featured := false;
    IF NEW.status NOT IN ('draft', 'pending') THEN
      RAISE EXCEPTION 'Only staff can publish a listing' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  NEW.is_featured := OLD.is_featured;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status NOT IN ('draft', 'pending', 'unpublished') THEN
    RAISE EXCEPTION 'Only staff can publish a listing' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_listing_moderation() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_enforce_listing_moderation ON public.marketplace_listings;
CREATE TRIGGER trg_enforce_listing_moderation BEFORE INSERT OR UPDATE ON public.marketplace_listings
FOR EACH ROW EXECUTE FUNCTION public.enforce_listing_moderation();

-- Tool ratings: authors cannot change the moderation state
CREATE OR REPLACE FUNCTION public.enforce_rating_moderation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF coalesce(auth.role(), 'service_role') = 'service_role'
     OR public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
     OR public.has_role(auth.uid(), 'moderator'::public.app_role) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'approved';
  ELSE
    NEW.status := OLD.status;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_rating_moderation() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_enforce_rating_moderation ON public.tool_ratings;
CREATE TRIGGER trg_enforce_rating_moderation BEFORE INSERT OR UPDATE ON public.tool_ratings
FOR EACH ROW EXECUTE FUNCTION public.enforce_rating_moderation();