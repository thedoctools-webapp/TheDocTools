
CREATE OR REPLACE FUNCTION public.notify_rating_moderated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tool_title text;
  v_tool_slug text;
  v_link text;
  v_title text;
  v_body text;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;
  IF NEW.status NOT IN ('approved', 'rejected') THEN
    RETURN NEW;
  END IF;
  IF NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.moderated_by IS NOT NULL AND NEW.moderated_by = NEW.user_id THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(title, name, slug), slug
    INTO v_tool_title, v_tool_slug
  FROM public.tools
  WHERE id = NEW.tool_id;

  v_link := '/my/reviews';

  IF NEW.status = 'approved' THEN
    v_title := 'Your review was approved';
    v_body := COALESCE('Your review of "' || v_tool_title || '" is now visible on the tool page.',
                       'Your review is now visible.');
  ELSE
    v_title := 'Your review was not approved';
    v_body := COALESCE('Your review of "' || v_tool_title || '" was not published. You can edit and resubmit.',
                       'Your review was not published.');
  END IF;

  INSERT INTO public.notifications (user_id, type, title, body, link, payload)
  VALUES (
    NEW.user_id,
    'rating_moderated',
    v_title,
    v_body,
    v_link,
    jsonb_build_object(
      'rating_id', NEW.id,
      'tool_id', NEW.tool_id,
      'tool_slug', v_tool_slug,
      'status', NEW.status
    )
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_rating_moderated ON public.tool_ratings;
CREATE TRIGGER trg_notify_rating_moderated
AFTER UPDATE OF status ON public.tool_ratings
FOR EACH ROW
EXECUTE FUNCTION public.notify_rating_moderated();
