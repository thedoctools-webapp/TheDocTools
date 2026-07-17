// Wave 26 | Marketplace listing version review flow.
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type ListingVersionStatus = "draft" | "submitted" | "in_review" | "approved" | "rejected";

export interface ListingVersionRow {
  id: string;
  listing_id: string;
  version: string;
  changelog: string | null;
  status: string;
  manifest: unknown;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  review_notes: string | null;
  created_at: string;
}

/** Admin: fetch versions across all listings, optionally filtered by status. */
export function useAdminListingVersions(status?: ListingVersionStatus | "all") {
  return useQuery({
    queryKey: ["listing-versions", "admin", status ?? "all"],
    queryFn: async () => {
      let q = supabase
        .from("listing_versions")
        .select("*, marketplace_listings(name, slug)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (status && status !== "all") q = q.eq("status", status);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as (ListingVersionRow & { marketplace_listings: { name: string; slug: string } | null })[];
    },
  });
}

/** Developer: versions for a listing they own. */
export function useListingVersions(listingId: string | undefined) {
  return useQuery({
    queryKey: ["listing-versions", listingId ?? ""],
    queryFn: async () => {
      if (!listingId) return [];
      const { data, error } = await supabase
        .from("listing_versions")
        .select("*")
        .eq("listing_id", listingId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ListingVersionRow[];
    },
    enabled: !!listingId,
  });
}

export function useSubmitListingVersion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { listing_id: string; version: string; changelog?: string }) => {
      const { error } = await supabase.from("listing_versions").insert({
        listing_id: v.listing_id,
        version: v.version,
        changelog: v.changelog ?? null,
        status: "submitted",
        submitted_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Version submitted for review");
      qc.invalidateQueries({ queryKey: ["listing-versions"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useReviewListingVersion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; status: "approved" | "rejected" | "in_review"; notes?: string }) => {
      const user = (await supabase.auth.getUser()).data.user;
      const { error } = await supabase
        .from("listing_versions")
        .update({
          status: v.status,
          review_notes: v.notes ?? null,
          reviewed_at: new Date().toISOString(),
          reviewed_by: user?.id ?? null,
        })
        .eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(`Version ${v.status.replace("_", " ")}`);
      qc.invalidateQueries({ queryKey: ["listing-versions"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/** Developer: listings owned by the current user. */
export function useMyListings() {
  return useQuery({
    queryKey: ["marketplace", "my-listings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("marketplace_listings")
        .select("id, name, slug, status, updated_at")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Developer: create a new marketplace listing (starts in `draft`). */
export function useCreateListing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      name: string;
      slug: string;
      description?: string;
      category?: string;
      tags?: string[];
      price_cents?: number;
    }) => {
      const user = (await supabase.auth.getUser()).data.user;
      if (!user?.id) throw new Error("Sign in to create a listing");
      const slug = v.slug
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      if (!slug) throw new Error("Slug is required");
      const { data, error } = await supabase
        .from("marketplace_listings")
        .insert({
          name: v.name.trim(),
          slug,
          description: v.description?.trim() || null,
          category: v.category?.trim() || null,
          tags: v.tags ?? [],
          price_cents: v.price_cents ?? 0,
          developer_id: user.id,
          status: "draft",
        })
        .select("id, slug")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Listing created | submit a version to enter review");
      qc.invalidateQueries({ queryKey: ["marketplace", "my-listings"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
