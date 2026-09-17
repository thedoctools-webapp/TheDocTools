ALTER TABLE public.tools
  ADD COLUMN IF NOT EXISTS pricing text,
  ADD COLUMN IF NOT EXISTS link text,
  ADD COLUMN IF NOT EXISTS category_label text,
  ADD COLUMN IF NOT EXISTS screenshot_url text;

GRANT SELECT ON public.tools TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tools TO authenticated;
GRANT ALL ON public.tools TO service_role;

CREATE INDEX IF NOT EXISTS tools_category_label_idx ON public.tools (category_label);