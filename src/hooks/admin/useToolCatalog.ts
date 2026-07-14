// Admin: Tool catalog management hooks (Wave 3).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface AdminTool {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category_id: string | null;
  icon_name: string | null;
  hero_image_url: string | null;
  lifecycle_state: string;
  visibility: string;
  is_published: boolean;
  is_featured: boolean;
  metadata_jsonb: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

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
        .select(
          "id, slug, title, description, category_id, icon_name, hero_image_url, lifecycle_state, visibility, is_published, is_featured, metadata_jsonb, created_at, updated_at",
        )
        .order("updated_at", { ascending: false })
        .limit(200);
      if (filters?.lifecycle) q = q.eq("lifecycle_state", filters.lifecycle);
      if (filters?.visibility) q = q.eq("visibility", filters.visibility);
      if (filters?.q) q = q.ilike("title", `%${filters.q}%`);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as AdminTool[];
    },
  });
}

export function useUpdateAdminTool() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: Partial<AdminTool> & { id: string },
    ) => {
      const { id, ...patch } = input;
      const { data, error } = await supabase
        .from("tools")
        .update(patch as never)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-tools"] });
    },
  });
}
