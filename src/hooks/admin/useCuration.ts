// Wave 12: Editorial curation admin hooks — manage is_featured + sort_order per tool.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface CurationTool {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category_id: string | null;
  is_featured: boolean;
  sort_order: number | null;
  updated_at: string;
}

export function useCurationTools(categoryId?: string) {
  return useQuery({
    queryKey: ["admin-curation-tools", categoryId ?? "all"],
    queryFn: async (): Promise<CurationTool[]> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let q: any = (supabase as any)
        .from("tools")
        .select("id, slug, title, description, category_id, is_featured, sort_order, updated_at")
        .eq("is_published", true)
        .eq("visibility", "public")
        .in("lifecycle_state", ["beta", "public"])
        .order("is_featured", { ascending: false })
        .order("sort_order", { ascending: true, nullsFirst: false })
        .order("title", { ascending: true })
        .limit(500);
      if (categoryId) q = q.eq("category_id", categoryId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as CurationTool[];
    },
  });
}

export function useUpdateCuration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: { id: string; is_featured?: boolean; sort_order?: number | null },
    ) => {
      const { id, ...patch } = input;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("tools")
        .update(patch)
        .eq("id", id)
        .select("id, is_featured, sort_order")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-curation-tools"] });
      qc.invalidateQueries({ queryKey: ["public-tools"] });
    },
  });
}
