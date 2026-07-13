import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type MarketplaceListing = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  developer_id: string;
  category: string | null;
  price_cents: number | null;
  currency: string | null;
  status: string;
  thumbnail: string | null;
  tags: string[] | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

export function usePublishedListings(search?: string) {
  return useQuery({
    queryKey: ["marketplace", "published", search ?? ""],
    queryFn: async () => {
      let q = supabase
        .from("marketplace_listings")
        .select("*")
        .eq("status", "published")
        .order("updated_at", { ascending: false })
        .limit(60);
      if (search && search.trim()) {
        q = q.ilike("name", `%${search.trim()}%`);
      }
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as MarketplaceListing[];
    },
  });
}

export function useListingBySlug(slug: string | undefined) {
  return useQuery({
    queryKey: ["marketplace", "listing", slug],
    queryFn: async () => {
      if (!slug) return null;
      const { data, error } = await supabase
        .from("marketplace_listings")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      return data as MarketplaceListing | null;
    },
    enabled: !!slug,
  });
}

export function usePendingListings() {
  return useQuery({
    queryKey: ["marketplace", "pending"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("marketplace_listings")
        .select("*")
        .in("status", ["pending", "in_review", "draft"])
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as MarketplaceListing[];
    },
  });
}

export function useModerateListing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "published" | "rejected" | "in_review" }) => {
      const { error } = await supabase
        .from("marketplace_listings")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      toast.success(`Listing ${vars.status}`);
      qc.invalidateQueries({ queryKey: ["marketplace"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
