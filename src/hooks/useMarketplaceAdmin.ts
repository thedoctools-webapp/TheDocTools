import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type ListingStatus = "draft" | "pending" | "in_review" | "published" | "rejected";

export function useAllListings(status?: ListingStatus | "all") {
  return useQuery({
    queryKey: ["marketplace", "admin", "listings", status ?? "all"],
    queryFn: async () => {
      let q = supabase
        .from("marketplace_listings")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(300);
      if (status && status !== "all") {
        q = q.eq("status", status);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useToggleListingFeature() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, is_featured }: { id: string; is_featured: boolean }) => {
      const { error } = await supabase
        .from("marketplace_listings")
        .update({ is_featured, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.is_featured ? "Listing featured" : "Removed from featured");
      qc.invalidateQueries({ queryKey: ["marketplace"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/** Install counts grouped by listing_id (top-N). */
export function useListingInstallCounts(limit = 50) {
  return useQuery({
    queryKey: ["marketplace", "admin", "installs", limit],
    queryFn: async () => {
      // Fetch installs rows; aggregate client-side (fine for typical volumes)
      const { data, error } = await supabase
        .from("listing_installs")
        .select("listing_id, installed_at")
        .order("installed_at", { ascending: false })
        .limit(5000);
      if (error) throw error;
      const counts = new Map<string, { count: number; last: string }>();
      for (const r of (data ?? []) as { listing_id: string; installed_at: string }[]) {
        const prev = counts.get(r.listing_id);
        if (!prev) counts.set(r.listing_id, { count: 1, last: r.installed_at });
        else counts.set(r.listing_id, { count: prev.count + 1, last: prev.last });
      }
      return Array.from(counts.entries())
        .map(([listing_id, v]) => ({ listing_id, ...v }))
        .sort((a, b) => b.count - a.count)
        .slice(0, limit);
    },
  });
}

export function useInstallCountFor(listingId: string | undefined) {
  return useQuery({
    queryKey: ["marketplace", "install-count", listingId ?? ""],
    queryFn: async () => {
      if (!listingId) return 0;
      const { count, error } = await supabase
        .from("listing_installs")
        .select("id", { count: "exact", head: true })
        .eq("listing_id", listingId);
      if (error) throw error;
      return count ?? 0;
    },
    enabled: !!listingId,
  });
}

export function useMarketplaceMetrics() {
  return useQuery({
    queryKey: ["marketplace", "admin", "metrics"],
    queryFn: async () => {
      const [pubR, pendR, rejR, featR, instR] = await Promise.all([
        supabase.from("marketplace_listings").select("id", { count: "exact", head: true }).eq("status", "published"),
        supabase.from("marketplace_listings").select("id", { count: "exact", head: true }).in("status", ["pending", "in_review", "draft"]),
        supabase.from("marketplace_listings").select("id", { count: "exact", head: true }).eq("status", "rejected"),
        supabase.from("marketplace_listings").select("id", { count: "exact", head: true }).eq("is_featured", true),
        supabase.from("listing_installs").select("id", { count: "exact", head: true }),
      ]);
      return {
        published: pubR.count ?? 0,
        pending: pendR.count ?? 0,
        rejected: rejR.count ?? 0,
        featured: featR.count ?? 0,
        installs: instR.count ?? 0,
      };
    },
  });
}

/** Recent installs for admin analytics stream. */
export function useRecentInstalls(limit = 20) {
  return useQuery({
    queryKey: ["marketplace", "admin", "recent-installs", limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("listing_installs")
        .select("id, listing_id, workspace_id, version, installed_at")
        .order("installed_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data ?? [];
    },
  });
}
