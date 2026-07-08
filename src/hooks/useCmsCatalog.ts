// CMS read-path hooks. Backend-driven catalog with a client fallback so
// nothing breaks when the CMS is empty or the feature flag is off.
//
// Guarded by `cms.tools.readFromDb` — when the flag is disabled (default),
// the hooks return the local `toolCategories.ts` catalog exactly as before.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import { categories as fallbackCategories, allTools as fallbackTools } from "@/lib/toolCategories";

export interface CmsCategory {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  sort_order: number;
  status: string;
}

export interface CmsTool {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category_id: string | null;
  category_slug: string | null;
  icon: string | null;
  tags: string[] | null;
  is_featured: boolean;
  is_popular: boolean;
  is_new: boolean;
  is_ai: boolean;
  is_premium: boolean;
  status: string;
  thumbnail: string | null;
}

const STALE = 5 * 60_000;

export function useCmsCategories() {
  const { isEnabled, isLoading: flagsLoading } = useFeatureFlags();
  const enabled = isEnabled("cms.tools.readFromDb");

  const query = useQuery({
    queryKey: ["cms.categories"],
    queryFn: async (): Promise<CmsCategory[]> => {
      const { data, error } = await supabase
        .from("categories")
        .select("id, slug, name, description, icon, sort_order, status")
        .eq("status", "published")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as CmsCategory[];
    },
    enabled,
    staleTime: STALE,
  });

  return {
    enabled,
    loading: flagsLoading || (enabled && query.isLoading),
    data: enabled ? (query.data ?? []) : null,
    fallback: fallbackCategories,
  };
}

export function useCmsTools(categorySlug?: string) {
  const { isEnabled, isLoading: flagsLoading } = useFeatureFlags();
  const enabled = isEnabled("cms.tools.readFromDb");

  const query = useQuery({
    queryKey: ["cms.tools", categorySlug ?? "all"],
    queryFn: async (): Promise<CmsTool[]> => {
      const q = supabase
        .from("tools")
        .select(
          "id, slug, name, description, category_id, icon, tags, is_featured, is_popular, is_new, is_ai, is_premium, status, thumbnail, category:categories(slug)",
        )
        .eq("status", "published")
        .order("sort_order", { ascending: true });
      const { data, error } = await q;
      if (error) throw error;
      const rows = (data ?? []).map((r: any) => ({
        ...r,
        category_slug: r.category?.slug ?? null,
      })) as CmsTool[];
      if (categorySlug && categorySlug !== "all") {
        return rows.filter((t) => t.category_slug === categorySlug);
      }
      return rows;
    },
    enabled,
    staleTime: STALE,
  });

  return {
    enabled,
    loading: flagsLoading || (enabled && query.isLoading),
    data: enabled ? (query.data ?? []) : null,
    fallback: fallbackTools,
  };
}
