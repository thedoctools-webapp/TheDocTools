import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

export function useFeaturedListings(limit = 6) {
  return useQuery({
    queryKey: ["marketplace", "featured", limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("marketplace_listings")
        .select("*")
        .eq("status", "published")
        .eq("is_featured", true)
        .order("updated_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMarketplaceSearch(params: { q?: string; category?: string }) {
  const { q, category } = params;
  return useQuery({
    queryKey: ["marketplace", "search", q ?? "", category ?? ""],
    queryFn: async () => {
      let query = supabase
        .from("marketplace_listings")
        .select("*")
        .eq("status", "published")
        .order("is_featured", { ascending: false })
        .order("updated_at", { ascending: false })
        .limit(100);
      if (q && q.trim()) query = query.ilike("name", `%${q.trim()}%`);
      if (category && category !== "all") query = query.eq("category", category);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMarketplaceCategories() {
  return useQuery({
    queryKey: ["marketplace", "categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("marketplace_listings")
        .select("category")
        .eq("status", "published")
        .not("category", "is", null);
      if (error) throw error;
      const set = new Set<string>();
      for (const r of (data ?? []) as { category: string | null }[]) {
        if (r.category) set.add(r.category);
      }
      return Array.from(set).sort();
    },
  });
}

export function useListingReviews(listingId: string | undefined, limit = 20) {
  return useQuery({
    queryKey: ["marketplace", "reviews", listingId ?? "", limit],
    queryFn: async () => {
      if (!listingId) return [];
      const { data, error } = await supabase
        .from("listing_reviews")
        .select("*")
        .eq("listing_id", listingId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!listingId,
  });
}

export function useMyListingReview(listingId: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["marketplace", "my-review", listingId ?? "", user?.id ?? ""],
    queryFn: async () => {
      if (!listingId || !user?.id) return null;
      const { data, error } = await supabase
        .from("listing_reviews")
        .select("*")
        .eq("listing_id", listingId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!listingId && !!user?.id,
  });
}

export function useSubmitListingReview() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async ({ listing_id, rating, review }: { listing_id: string; rating: number; review?: string | null }) => {
      if (!user?.id) throw new Error("Sign in to leave a review");
      const { error } = await supabase.from("listing_reviews").upsert(
        {
          listing_id,
          user_id: user.id,
          rating,
          review: review ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "listing_id,user_id" }
      );
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success("Review submitted");
      qc.invalidateQueries({ queryKey: ["marketplace", "reviews", v.listing_id] });
      qc.invalidateQueries({ queryKey: ["marketplace", "my-review", v.listing_id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/** Attempts to install a listing into a workspace where the user is owner/admin. */
export function useInstallListing() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async ({ listing_id, version }: { listing_id: string; version?: string | null }) => {
      if (!user?.id) throw new Error("Sign in to install");
      // Find an eligible workspace
      const { data: ws, error: wsErr } = await supabase
        .from("workspace_members")
        .select("workspace_id, role, status")
        .eq("user_id", user.id)
        .eq("status", "active")
        .in("role", ["owner", "admin"])
        .limit(1);
      if (wsErr) throw wsErr;
      const workspaceId = ws?.[0]?.workspace_id;
      if (!workspaceId) {
        throw new Error("Create a workspace first (you need owner or admin access).");
      }
      const { error } = await supabase.from("listing_installs").insert({
        listing_id,
        workspace_id: workspaceId,
        version: version ?? null,
        installed_by: user.id,
      });
      if (error) throw error;
      return { workspace_id: workspaceId };
    },
    onSuccess: () => {
      toast.success("Listing installed to your workspace");
      qc.invalidateQueries({ queryKey: ["marketplace"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
