-- 1+2. Backend-only functions
REVOKE ALL ON FUNCTION public.execution_cache_get(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execution_cache_get(text) TO service_role;
REVOKE ALL ON FUNCTION public.check_and_consume_ai_budget(uuid, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_consume_ai_budget(uuid, text, integer) TO service_role;

-- 3. Support metrics: role-checked wrapper around the existing aggregate
ALTER FUNCTION public.cs_support_metrics(timestamptz) RENAME TO cs_support_metrics_unchecked;
REVOKE ALL ON FUNCTION public.cs_support_metrics_unchecked(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cs_support_metrics_unchecked(timestamptz) TO service_role;

CREATE FUNCTION public.cs_support_metrics(_since timestamptz DEFAULT (now() - interval '30 days'))
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF coalesce(auth.role(), 'service_role') <> 'service_role' AND NOT (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
    OR public.has_role(auth.uid(), 'support'::public.app_role)
    OR public.has_role(auth.uid(), 'manager'::public.app_role)
  ) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN public.cs_support_metrics_unchecked(_since);
END;
$$;
REVOKE ALL ON FUNCTION public.cs_support_metrics(timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cs_support_metrics(timestamptz) TO authenticated, service_role;

-- 4. Activity records: no anonymous callers, actor cannot be chosen by a browser caller
CREATE OR REPLACE FUNCTION public.emit_service_event(_event_name text, _aggregate_type text DEFAULT NULL::text, _aggregate_id text DEFAULT NULL::text, _payload jsonb DEFAULT '{}'::jsonb, _actor_id uuid DEFAULT NULL::uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _id UUID;
  _actor UUID;
BEGIN
  IF coalesce(auth.role(), 'service_role') = 'service_role' THEN
    _actor := COALESCE(_actor_id, auth.uid());
  ELSE
    _actor := auth.uid();
    IF _actor IS NULL THEN
      RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO public.service_events (event_name, aggregate_type, aggregate_id, actor_id, payload)
  VALUES (_event_name, _aggregate_type, _aggregate_id, _actor, COALESCE(_payload, '{}'::jsonb))
  RETURNING id INTO _id;

  PERFORM public.enqueue_outbox(
    _event_name,
    jsonb_build_object(
      'event_id', _id,
      'event_name', _event_name,
      'aggregate_type', _aggregate_type,
      'aggregate_id', _aggregate_id,
      'actor_id', _actor,
      'payload', COALESCE(_payload, '{}'::jsonb)
    ),
    _aggregate_type,
    _aggregate_id
  );

  RETURN _id;
END;
$function$;
REVOKE ALL ON FUNCTION public.emit_service_event(text, text, text, jsonb, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.emit_service_event(text, text, text, jsonb, uuid) TO authenticated, service_role;

-- 5. API keys: owners cannot change limits or scopes
CREATE OR REPLACE FUNCTION public.protect_api_key_limits()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF coalesce(auth.role(), 'service_role') <> 'service_role' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.rate_limit_per_min := 60;
      NEW.scopes := ARRAY['read'::text];
    ELSE
      NEW.rate_limit_per_min := OLD.rate_limit_per_min;
      NEW.scopes := OLD.scopes;
      NEW.user_id := OLD.user_id;
      NEW.key_hash := OLD.key_hash;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_protect_api_key_limits ON public.api_keys;
CREATE TRIGGER trg_protect_api_key_limits BEFORE INSERT OR UPDATE ON public.api_keys
FOR EACH ROW EXECUTE FUNCTION public.protect_api_key_limits();

-- 6. AI usage records: system-set time
CREATE OR REPLACE FUNCTION public.stamp_ai_run_created_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF coalesce(auth.role(), 'service_role') <> 'service_role' THEN
    NEW.created_at := now();
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_stamp_ai_run_created_at ON public.ai_runs;
CREATE TRIGGER trg_stamp_ai_run_created_at BEFORE INSERT ON public.ai_runs
FOR EACH ROW EXECUTE FUNCTION public.stamp_ai_run_created_at();

-- 7. Blog comments: edits by the author return to moderation
CREATE OR REPLACE FUNCTION public.enforce_comment_status_on_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF coalesce(auth.role(), 'service_role') <> 'service_role' AND NOT (
    public.has_role(auth.uid(), 'moderator'::public.app_role)
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  ) THEN
    IF (to_jsonb(NEW) - 'status' - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'status' - 'updated_at') THEN
      NEW.status := 'pending';
    ELSE
      NEW.status := OLD.status;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_comment_status_on_update() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_enforce_comment_status_update ON public.blog_comments;
CREATE TRIGGER trg_enforce_comment_status_update BEFORE UPDATE ON public.blog_comments
FOR EACH ROW EXECUTE FUNCTION public.enforce_comment_status_on_update();

-- 8. Listing versions: only staff review
CREATE OR REPLACE FUNCTION public.enforce_listing_version_review()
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
    IF NEW.status NOT IN ('draft', 'submitted') THEN
      RAISE EXCEPTION 'Only staff can review a listing version' USING ERRCODE = '42501';
    END IF;
    NEW.reviewed_at := NULL;
    NEW.reviewed_by := NULL;
    NEW.review_notes := NULL;
    RETURN NEW;
  END IF;

  NEW.reviewed_at := OLD.reviewed_at;
  NEW.reviewed_by := OLD.reviewed_by;
  NEW.review_notes := OLD.review_notes;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status NOT IN ('draft', 'submitted') THEN
    RAISE EXCEPTION 'Only staff can review a listing version' USING ERRCODE = '42501';
  END IF;
  IF NEW.status = OLD.status AND OLD.status NOT IN ('draft', 'submitted')
     AND (to_jsonb(NEW) - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'updated_at') THEN
    RAISE EXCEPTION 'A reviewed version cannot be edited. Submit a new version instead.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_listing_version_review() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_enforce_listing_version_review ON public.listing_versions;
CREATE TRIGGER trg_enforce_listing_version_review BEFORE INSERT OR UPDATE ON public.listing_versions
FOR EACH ROW EXECUTE FUNCTION public.enforce_listing_version_review();