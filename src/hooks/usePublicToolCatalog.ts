import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Public, read-only view of the tool catalog stored in the database.
 * Admin edits (name, description, pricing, screenshot) made in
 * /admin/tools flow through here to the public catalog page.
 * Falls back to an empty list on error so the built-in catalog still renders.
 */
export type PublicTool = {
  slug: string;
  name: string;
  title: string | null;
  description: string | null;
  category_label: string | null;
  pricing: string | null;
  link: string | null;
  screenshot_url: string | null;
  tags: string[] | null;
  is_featured: boolean | null;
};

export const usePublicToolCatalog = () =>
  useQuery({
    queryKey: ["public-tool-catalog"],
    queryFn: async (): Promise<PublicTool[]> => {
      const { data, error } = await supabase
        .from("tools")
        .select(
          "slug,name,title,description,category_label,pricing,link,screenshot_url,tags,is_featured"
        )
        .eq("is_published", true)
        .order("name", { ascending: true });
      if (error) {
        console.error("Failed to load tool catalog:", error.message);
        return [];
      }
      return (data ?? []) as PublicTool[];
    },
    staleTime: 5 * 60 * 1000,
  });
