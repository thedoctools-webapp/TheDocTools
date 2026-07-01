
-- ============ CATEGORIES ============
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  icon text,
  parent_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  sort_order int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'published',
  seo_title text,
  seo_description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.categories TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published categories"
  ON public.categories FOR SELECT
  USING (status = 'published' OR public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Editors can manage categories"
  ON public.categories FOR ALL
  USING (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE INDEX idx_categories_status ON public.categories(status);
CREATE INDEX idx_categories_parent ON public.categories(parent_id);
CREATE INDEX idx_categories_sort ON public.categories(sort_order);

CREATE TRIGGER trg_categories_updated
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ TOOLS ============
CREATE TABLE public.tools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  description text,
  long_description text,
  seo_title text,
  seo_description text,
  og_image text,
  tags text[] NOT NULL DEFAULT '{}',
  difficulty text NOT NULL DEFAULT 'easy',
  status text NOT NULL DEFAULT 'published',
  is_featured boolean NOT NULL DEFAULT false,
  is_popular boolean NOT NULL DEFAULT false,
  is_new boolean NOT NULL DEFAULT false,
  is_ai boolean NOT NULL DEFAULT false,
  is_premium boolean NOT NULL DEFAULT false,
  version text NOT NULL DEFAULT '1.0.0',
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  thumbnail text,
  demo_url text,
  icon text,
  schema_jsonb jsonb NOT NULL DEFAULT '{}'::jsonb,
  faqs jsonb NOT NULL DEFAULT '[]'::jsonb,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tools TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tools TO authenticated;
GRANT ALL ON public.tools TO service_role;
ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published tools"
  ON public.tools FOR SELECT
  USING (status = 'published' OR public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "Editors can manage tools"
  ON public.tools FOR ALL
  USING (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE INDEX idx_tools_slug ON public.tools(slug);
CREATE INDEX idx_tools_category_status ON public.tools(category_id, status);
CREATE INDEX idx_tools_featured ON public.tools(is_featured) WHERE is_featured = true;
CREATE INDEX idx_tools_popular ON public.tools(is_popular) WHERE is_popular = true;
CREATE INDEX idx_tools_tags ON public.tools USING gin(tags);

CREATE TRIGGER trg_tools_updated
  BEFORE UPDATE ON public.tools
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ TOOL VERSIONS ============
CREATE TABLE public.tool_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  version text NOT NULL,
  changelog text,
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tool_versions TO authenticated;
GRANT ALL ON public.tool_versions TO service_role;
ALTER TABLE public.tool_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Editors can manage tool versions"
  ON public.tool_versions FOR ALL
  USING (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE INDEX idx_tool_versions_tool ON public.tool_versions(tool_id, created_at DESC);

-- ============ TOOL SCREENSHOTS ============
CREATE TABLE public.tool_screenshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  url text NOT NULL,
  alt text,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tool_screenshots TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tool_screenshots TO authenticated;
GRANT ALL ON public.tool_screenshots TO service_role;
ALTER TABLE public.tool_screenshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view screenshots"
  ON public.tool_screenshots FOR SELECT USING (true);

CREATE POLICY "Editors can manage screenshots"
  ON public.tool_screenshots FOR ALL
  USING (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE INDEX idx_tool_screenshots_tool ON public.tool_screenshots(tool_id, sort_order);

-- ============ TOOL RELATED ============
CREATE TABLE public.tool_related (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  related_tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(tool_id, related_tool_id)
);
GRANT SELECT ON public.tool_related TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tool_related TO authenticated;
GRANT ALL ON public.tool_related TO service_role;
ALTER TABLE public.tool_related ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view related tools"
  ON public.tool_related FOR SELECT USING (true);

CREATE POLICY "Editors can manage related tools"
  ON public.tool_related FOR ALL
  USING (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE INDEX idx_tool_related_tool ON public.tool_related(tool_id);

-- ============ TOOL RATINGS ============
CREATE TABLE public.tool_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(tool_id, user_id)
);
GRANT SELECT ON public.tool_ratings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tool_ratings TO authenticated;
GRANT ALL ON public.tool_ratings TO service_role;
ALTER TABLE public.tool_ratings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view ratings"
  ON public.tool_ratings FOR SELECT USING (true);

CREATE POLICY "Users can insert own rating"
  ON public.tool_ratings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own rating"
  ON public.tool_ratings FOR UPDATE
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own rating"
  ON public.tool_ratings FOR DELETE
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'moderator') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE INDEX idx_tool_ratings_tool ON public.tool_ratings(tool_id);
CREATE INDEX idx_tool_ratings_user ON public.tool_ratings(user_id);

CREATE TRIGGER trg_tool_ratings_updated
  BEFORE UPDATE ON public.tool_ratings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ TOOL FAQS ============
CREATE TABLE public.tool_faqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id uuid NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  question text NOT NULL,
  answer text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tool_faqs TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tool_faqs TO authenticated;
GRANT ALL ON public.tool_faqs TO service_role;
ALTER TABLE public.tool_faqs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view FAQs"
  ON public.tool_faqs FOR SELECT USING (true);

CREATE POLICY "Editors can manage FAQs"
  ON public.tool_faqs FOR ALL
  USING (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'editor') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super_admin'));

CREATE INDEX idx_tool_faqs_tool ON public.tool_faqs(tool_id, sort_order);

CREATE TRIGGER trg_tool_faqs_updated
  BEFORE UPDATE ON public.tool_faqs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ TOOL USAGE DAILY ROLLUP ============
CREATE TABLE public.tool_usage_daily (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_name text NOT NULL,
  day date NOT NULL,
  usage_count bigint NOT NULL DEFAULT 0,
  unique_users bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(tool_name, day)
);
GRANT SELECT ON public.tool_usage_daily TO anon;
GRANT SELECT ON public.tool_usage_daily TO authenticated;
GRANT ALL ON public.tool_usage_daily TO service_role;
ALTER TABLE public.tool_usage_daily ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view usage rollups"
  ON public.tool_usage_daily FOR SELECT USING (true);

CREATE INDEX idx_tool_usage_daily_tool_day ON public.tool_usage_daily(tool_name, day DESC);
CREATE INDEX idx_tool_usage_daily_day ON public.tool_usage_daily(day DESC);
