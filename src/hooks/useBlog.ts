// Blog read-path hooks. Backed by TanStack Query with a 5-minute staleTime so
// list pages navigate instantly. Guarded by `cms.blog.readFromDb` — when the
// flag is off the queries are disabled and consumers can render an empty state
// or fall back to a static list.
import { readAllRows } from "@/lib/accountExport";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";

export interface BlogCategory {
  id: string;
  slug: string;
  name: string;
  sort_order: number;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  cover_image: string | null;
  published_at: string | null;
  reading_time_min: number | null;
  category_id: string | null;
  is_featured: boolean;
  category?: { slug: string; name: string } | null;
}

const STALE = 5 * 60_000;

export function useBlogCategories() {
  const { isEnabled } = useFeatureFlags();
  const enabled = isEnabled("cms.blog.readFromDb");
  const q = useQuery({
    queryKey: ["cms.blog.categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_categories")
        .select("id, slug, name, sort_order")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as BlogCategory[];
    },
    enabled,
    staleTime: STALE,
  });
  return { data: q.data ?? [], loading: enabled && q.isLoading, enabled };
}

export function useBlogPosts(categorySlug?: string) {
  const { isEnabled } = useFeatureFlags();
  const enabled = isEnabled("cms.blog.readFromDb");
  const q = useQuery({
    queryKey: ["cms.blog.posts", categorySlug ?? "all"],
    queryFn: async () => {
      let list = await readAllRows<BlogPost>("published blog posts", (lo, hi) => supabase.from("blog_posts")
        .select("id, slug, title, excerpt, cover_image, published_at, reading_time_min, category_id, is_featured, category:blog_categories(slug, name)")
        .eq("status", "published").is("deleted_at", null).or(`published_at.is.null,published_at.lte.${new Date().toISOString()}`)
        .order("published_at", { ascending: false }).order("id").range(lo, hi));
      if (categorySlug && categorySlug !== "all") {
        list = list.filter((p) => p.category?.slug === categorySlug);
      }
      return list;
    },
    enabled,
    staleTime: STALE,
  });
  return { data: q.data ?? [], loading: enabled && q.isLoading, enabled };
}
