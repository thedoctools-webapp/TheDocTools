import { useQuery } from "@tanstack/react-query";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";

export interface DocSection {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sort_order: number;
  pages: DocPage[];
}

export interface DocPage {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  section_id: string | null;
  sort_order: number;
}

export function useDocSpace(spaceSlug = "help") {
  // Read the already-public published pages directly. The existing space row
  // has status "active" and cannot be read anonymously; do not broaden RLS.
  const query = useQuery({
    queryKey: ["docs.public", spaceSlug],
    queryFn: async () => {
      const [secs, pgs] = await Promise.all([
        readAllRows<Omit<DocSection, "pages">>("documentation sections", (lo, hi) => supabase.from("doc_sections")
          .select("id, slug, name, description, sort_order").order("sort_order").order("id").range(lo, hi)),
        readAllRows<DocPage>("documentation pages", (lo, hi) => supabase.from("doc_pages")
          .select("id, slug, title, excerpt, section_id, sort_order").eq("status", "published").is("deleted_at", null)
          .or(`published_at.is.null,published_at.lte.${new Date().toISOString()}`)
          .order("sort_order").order("id").range(lo, hi)),
      ]);
      return secs.map((s) => ({ ...s, pages: pgs.filter((p) => p.section_id === s.id) })).filter((s) => s.pages.length > 0);
    },
    staleTime: 5 * 60_000,
  });
  return { sections: query.data ?? [], loading: query.isLoading, error: query.error };
}
