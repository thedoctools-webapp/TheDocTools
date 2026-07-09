
CREATE TABLE public.changelog_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version TEXT NOT NULL,
  title TEXT NOT NULL,
  tag TEXT NOT NULL DEFAULT 'Feature',
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  body_mdx TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  released_at TIMESTAMPTZ,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT changelog_entries_status_chk CHECK (status IN ('draft','published','archived')),
  CONSTRAINT changelog_entries_tag_chk CHECK (tag IN ('Feature','Fix','Security','Improvement','Breaking'))
);

CREATE UNIQUE INDEX changelog_entries_version_key ON public.changelog_entries (version);
CREATE INDEX changelog_entries_released_idx ON public.changelog_entries (released_at DESC NULLS LAST);
CREATE INDEX changelog_entries_status_idx ON public.changelog_entries (status);

GRANT SELECT ON public.changelog_entries TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.changelog_entries TO authenticated;
GRANT ALL ON public.changelog_entries TO service_role;

ALTER TABLE public.changelog_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Published changelog is public"
  ON public.changelog_entries FOR SELECT
  USING (status = 'published' OR public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE POLICY "Admins manage changelog"
  ON public.changelog_entries FOR ALL
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'super_admin'::app_role));

CREATE TRIGGER update_changelog_entries_updated_at
  BEFORE UPDATE ON public.changelog_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
