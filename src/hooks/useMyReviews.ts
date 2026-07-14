import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

export type MyToolReview = {
  id: string;
  tool_id: string;
  rating: number;
  review: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  tool?: { id: string; slug: string; name: string } | null;
};

export function useMyToolReviews() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-reviews", "tools", user?.id ?? ""],
    queryFn: async () => {
      if (!user?.id) return [] as MyToolReview[];
      const { data, error } = await supabase
        .from("tool_ratings")
        .select("id, tool_id, rating, review, status, created_at, updated_at, tools:tool_id(id, slug, name)")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((r) => {
        const anyR = r as Record<string, unknown>;
        return { ...(anyR as MyToolReview), tool: (anyR.tools as MyToolReview["tool"]) ?? null };
      }) as MyToolReview[];
    },
    enabled: !!user?.id,
  });
}

export function useMyListingReviews() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-reviews", "listings", user?.id ?? ""],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("listing_reviews")
        .select("id, listing_id, rating, review, created_at, updated_at, marketplace_listings:listing_id(id, slug, name)")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user?.id,
  });
}

export function useDeleteMyToolReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tool_ratings").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Review deleted");
      qc.invalidateQueries({ queryKey: ["my-reviews"] });
      qc.invalidateQueries({ queryKey: ["tool-ratings"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteMyListingReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("listing_reviews").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Review deleted");
      qc.invalidateQueries({ queryKey: ["my-reviews"] });
      qc.invalidateQueries({ queryKey: ["marketplace", "reviews"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
