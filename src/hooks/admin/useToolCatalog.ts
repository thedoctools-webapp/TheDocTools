// Admin: Tool catalog management hooks.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { categories } from "@/lib/toolCategories";

export interface AdminTool {
  id: string;
  slug: string;
  title: string | null;
  name: string;
  description: string | null;
  category_id: string | null;
  category_label: string | null;
  pricing: string | null;
  link: string | null;
  screenshot_url: string | null;
  icon_name: string | null;
  hero_image_url: string | null;
  lifecycle_state: string;
  visibility: string;
  status: string;
  is_published: boolean;
  is_featured: boolean;
  metadata_jsonb: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

const COLUMNS =
  "id, slug, title, name, description, category_id, category_label, pricing, link, screenshot_url, icon_name, hero_image_url, lifecycle_state, visibility, status, is_published, is_featured, metadata_jsonb, created_at, updated_at";

export function useAdminTools(filters?: {
  lifecycle?: string;
  visibility?: string;
  q?: string;
}) {
  return useQuery({
    queryKey: ["admin-tools", filters],
    queryFn: async (): Promise<AdminTool[]> => {
      let q = supabase
        .from("tools")
        .select(COLUMNS)
        .order("updated_at", { ascending: false })
        .limit(500);
      if (filters?.lifecycle) q = q.eq("lifecycle_state", filters.lifecycle);
      if (filters?.visibility) q = q.eq("visibility", filters.visibility);
      if (filters?.q) q = q.ilike("name", `%${filters.q}%`);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as AdminTool[];
    },
  });
}

export interface ToolInput {
  name: string;
  slug: string;
  description?: string | null;
  category_label?: string | null;
  pricing?: string | null;
  link?: string | null;
  screenshot_url?: string | null;
}

export function useCreateAdminTool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: ToolInput) => {
      const row = {
        ...input,
        title: input.name,
        slug: input.slug.trim().replace(/^\/+/, ""),
      };
      const { data, error } = await supabase
        .from("tools")
        .insert(row as never)
        .select(COLUMNS)
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-tools"] }),
  });
}

export function useUpdateAdminTool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<AdminTool> & { id: string }) => {
      const { id, created_at: _c, updated_at: _u, ...patch } = input;
      const { data, error } = await supabase
        .from("tools")
        .update(patch as never)
        .eq("id", id)
        .select(COLUMNS)
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-tools"] }),
  });
}

export function useDeleteAdminTool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tools").delete().eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-tools"] }),
  });
}

/** One-time import of the built-in tool list into the database catalog. */
export function useImportBuiltInTools() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data: existing, error: readError } = await supabase
        .from("tools")
        .select("slug")
        .limit(2000);
      if (readError) throw readError;
      const known = new Set((existing ?? []).map((r) => r.slug));

      const rows = categories.flatMap((cat) =>
        cat.tools.map((t) => ({
          slug: t.href.replace(/^\/+/, ""),
          name: t.title,
          title: t.title,
          description: t.description,
          category_label: cat.label,
          pricing: "Free",
          link: t.href,
          tags: t.tags,
          status: "published",
          is_published: true,
          is_featured: !!t.isPopular,
          lifecycle_state: "public",
          visibility: "public",
        })),
      );

      const pending = rows.filter((r) => !known.has(r.slug));
      let inserted = 0;
      for (let i = 0; i < pending.length; i += 100) {
        const chunk = pending.slice(i, i + 100);
        const { error } = await supabase.from("tools").insert(chunk as never);
        if (error) throw error;
        inserted += chunk.length;
      }
      return { inserted, skipped: rows.length - pending.length };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-tools"] }),
  });
}

/**
 * Uploads a screenshot for a tool into the private `tool-screenshots` bucket
 * and returns a long-lived signed URL to store on the tool row. The bucket is
 * private (public buckets are blocked by workspace policy), but a read policy
 * lets visitors load the signed URL.
 */
export async function uploadToolScreenshot(slug: string, file: File): Promise<string> {
  const ext = (file.name.split(".").pop() || "png").toLowerCase();
  const path = `${slug || "tool"}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from("tool-screenshots")
    .upload(path, file, { upsert: true, contentType: file.type || undefined });
  if (error) throw error;
  const TEN_YEARS = 60 * 60 * 24 * 365 * 10;
  const { data, error: signError } = await supabase.storage
    .from("tool-screenshots")
    .createSignedUrl(path, TEN_YEARS);
  if (signError) throw signError;
  return data.signedUrl;
}
