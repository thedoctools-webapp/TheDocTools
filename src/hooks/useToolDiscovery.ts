// Wave 6: Public tool discovery and ratings hooks.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/* ---------- Ratings ---------- */
export interface ToolRating {
  id: string;
  tool_id: string;
  user_id: string;
  rating: number;
  review: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ToolRatingSummary {
  count: number;
  average: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export function useToolRatingSummary(toolId: string | undefined) {
  return useQuery({
    enabled: !!toolId,
    queryKey: ["tool-rating-summary", toolId],
    queryFn: async (): Promise<ToolRatingSummary> => {
      const { data, error } = await supabase
        .from("tool_ratings")
        .select("rating")
        .eq("tool_id", toolId!)
        .eq("status", "approved");
      if (error) throw error;
      const rows = data ?? [];
      const dist: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      let sum = 0;
      for (const r of rows) {
        const k = Math.max(1, Math.min(5, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
        dist[k] += 1;
        sum += r.rating;
      }
      return {
        count: rows.length,
        average: rows.length ? sum / rows.length : 0,
        distribution: dist,
      };
    },
  });
}

export function useToolRatings(toolId: string | undefined, limit = 25) {
  return useQuery({
    enabled: !!toolId,
    queryKey: ["tool-ratings", toolId, limit],
    queryFn: async (): Promise<ToolRating[]> => {
      const { data, error } = await supabase
        .from("tool_ratings")
        .select("*")
        .eq("tool_id", toolId!)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []) as unknown as ToolRating[];
    },
  });
}

export function useMyToolRating(toolId: string | undefined) {
  return useQuery({
    enabled: !!toolId,
    queryKey: ["tool-rating-mine", toolId],
    queryFn: async (): Promise<ToolRating | null> => {
      const { data: userRes } = await supabase.auth.getUser();
      if (!userRes.user) return null;
      const { data, error } = await supabase
        .from("tool_ratings")
        .select("*")
        .eq("tool_id", toolId!)
        .eq("user_id", userRes.user.id)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as ToolRating | null;
    },
  });
}

export function useSubmitToolRating() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { tool_id: string; rating: number; review?: string | null }) => {
      const { data: userRes } = await supabase.auth.getUser();
      if (!userRes.user) throw new Error("You must be signed in to rate a tool.");
      const payload = {
        tool_id: input.tool_id,
        user_id: userRes.user.id,
        rating: input.rating,
        review: input.review ?? null,
      };
      const { data, error } = await supabase
        .from("tool_ratings")
        .upsert(payload, { onConflict: "tool_id,user_id" })
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["tool-rating-summary", vars.tool_id] });
      qc.invalidateQueries({ queryKey: ["tool-ratings", vars.tool_id] });
      qc.invalidateQueries({ queryKey: ["tool-rating-mine", vars.tool_id] });
    },
  });
}

export function useDeleteMyRating() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (toolId: string) => {
      const { data: userRes } = await supabase.auth.getUser();
      if (!userRes.user) throw new Error("Not signed in.");
      const { error } = await supabase
        .from("tool_ratings")
        .delete()
        .eq("tool_id", toolId)
        .eq("user_id", userRes.user.id);
      if (error) throw error;
      return toolId;
    },
    onSuccess: (toolId) => {
      qc.invalidateQueries({ queryKey: ["tool-rating-summary", toolId] });
      qc.invalidateQueries({ queryKey: ["tool-ratings", toolId] });
      qc.invalidateQueries({ queryKey: ["tool-rating-mine", toolId] });
    },
  });
}

/* ---------- Public Discovery ---------- */
export interface PublicTool {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category_id: string | null;
  icon_name: string | null;
  hero_image_url: string | null;
  is_featured: boolean;
  updated_at: string;
}

export interface ToolDiscoveryFilters {
  categoryId?: string;
  featuredOnly?: boolean;
  q?: string;
  limit?: number;
}

export function usePublicTools(filters: ToolDiscoveryFilters = {}) {
  return useQuery({
    queryKey: ["public-tools", filters],
    queryFn: async (): Promise<PublicTool[]> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let q: any = (supabase as any)
        .from("tools")
        .select(
          "id, slug, title, description, category_id, icon_name, hero_image_url, is_featured, updated_at",
        )
        .eq("is_published", true)
        .eq("visibility", "public")
        .in("lifecycle_state", ["beta", "public"]);
      if (filters.categoryId) q = q.eq("category_id", filters.categoryId);
      if (filters.featuredOnly) q = q.eq("is_featured", true);
      if (filters.q) q = q.ilike("title", `%${filters.q}%`);
      q = q.order("is_featured", { ascending: false })
        .order("updated_at", { ascending: false })
        .limit(filters.limit ?? 60);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as PublicTool[];
    },
  });
}

/* ---------- Marketplace Listings (public) ---------- */
export interface PublicListing {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  icon_url: string | null;
  install_count: number;
  status: string;
  updated_at: string;
}

export function usePublicMarketplaceListings(q?: string) {
  return useQuery({
    queryKey: ["public-marketplace-listings", q ?? ""],
    queryFn: async (): Promise<PublicListing[]> => {
      const base = supabase
        .from("marketplace_listings")
        .select("id, slug, title, summary, icon_url, install_count, status, updated_at")
        .eq("status", "published");
      const filtered = q ? base.ilike("title", `%${q}%`) : base;
      const { data, error } = await filtered
        .order("install_count", { ascending: false })
        .limit(60);
      if (error) throw error;
      return (data ?? []) as unknown as PublicListing[];
    },
  });
}
