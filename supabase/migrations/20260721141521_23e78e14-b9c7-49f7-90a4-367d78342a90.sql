
-- Fix 1: grant SELECT to anon/authenticated on read-only public tables so
-- existing "public read" RLS policies can actually return rows.
GRANT SELECT ON public.tools TO anon, authenticated;
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT SELECT ON public.i18n_locales TO anon, authenticated;
GRANT SELECT ON public.i18n_translations TO anon, authenticated;
GRANT SELECT ON public.i18n_namespaces TO anon, authenticated;
GRANT SELECT ON public.i18n_strings TO anon, authenticated;

-- Fix 2: schema drift on public.tools. Hooks and admin pages read/write
-- columns that never existed: title, is_published, icon_name, hero_image_url.
-- Add them as plain nullable columns and backfill from existing fields so
-- reads succeed and writes (admin catalog) persist.
ALTER TABLE public.tools
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS is_published boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS icon_name text,
  ADD COLUMN IF NOT EXISTS hero_image_url text;

UPDATE public.tools
   SET title = COALESCE(title, name),
       is_published = COALESCE(is_published, (status = 'published')),
       icon_name = COALESCE(icon_name, icon),
       hero_image_url = COALESCE(hero_image_url, banner_url);

-- Keep the aliases in sync going forward: when a row is inserted or updated
-- without the alias set, mirror it from the source column.
CREATE OR REPLACE FUNCTION public.tools_sync_aliases()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.title IS NULL THEN NEW.title := NEW.name; END IF;
  IF NEW.icon_name IS NULL THEN NEW.icon_name := NEW.icon; END IF;
  IF NEW.hero_image_url IS NULL THEN NEW.hero_image_url := NEW.banner_url; END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tools_sync_aliases ON public.tools;
CREATE TRIGGER trg_tools_sync_aliases
BEFORE INSERT OR UPDATE ON public.tools
FOR EACH ROW EXECUTE FUNCTION public.tools_sync_aliases();
