import { useEffect, useState } from "react";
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
  const [sections, setSections] = useState<DocSection[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: space } = await supabase
        .from("doc_spaces")
        .select("id")
        .eq("slug", spaceSlug)
        .maybeSingle();
      if (!space) { if (!cancelled) { setSections([]); setLoading(false); } return; }
      const [{ data: secs }, { data: pgs }] = await Promise.all([
        supabase.from("doc_sections").select("id, slug, name, description, sort_order").eq("space_id", space.id).order("sort_order"),
        supabase.from("doc_pages").select("id, slug, title, excerpt, section_id, sort_order").eq("space_id", space.id).eq("status", "published").order("sort_order"),
      ]);
      const grouped = (secs ?? []).map((s: any) => ({
        ...s,
        pages: (pgs ?? []).filter((p: any) => p.section_id === s.id),
      })) as DocSection[];
      if (!cancelled) { setSections(grouped); setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [spaceSlug]);
  return { sections, loading };
}
