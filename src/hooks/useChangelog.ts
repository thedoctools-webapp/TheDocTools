// P22 content ops: hooks for the DB-backed changelog.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type ChangelogEntry = {
  id: string;
  version: string;
  title: string;
  tag: string;
  items: string[];
  body_mdx: string | null;
  status: "draft" | "published" | "archived";
  released_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

const KEY = ["changelog_entries"] as const;

function normalize(row: any): ChangelogEntry {
  return {
    ...row,
    items: Array.isArray(row.items) ? row.items : [],
  };
}

export function usePublishedChangelog() {
  return useQuery({
    queryKey: [...KEY, "published"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("changelog_entries")
        .select("*")
        .eq("status", "published")
        .order("released_at", { ascending: false, nullsFirst: false })
        .order("sort_order", { ascending: false });
      if (error) throw error;
      return (data ?? []).map(normalize);
    },
  });
}

export function useAllChangelog() {
  return useQuery({
    queryKey: [...KEY, "all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("changelog_entries")
        .select("*")
        .order("released_at", { ascending: false, nullsFirst: false })
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map(normalize);
    },
  });
}

export function useSaveChangelog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (entry: Partial<ChangelogEntry> & { version: string; title: string }) => {
      const payload = {
        version: entry.version,
        title: entry.title,
        tag: entry.tag ?? "Feature",
        items: entry.items ?? [],
        body_mdx: entry.body_mdx ?? null,
        status: entry.status ?? "draft",
        released_at: entry.released_at ?? null,
        sort_order: entry.sort_order ?? 0,
      };
      if (entry.id) {
        const { error } = await supabase.from("changelog_entries").update(payload).eq("id", entry.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("changelog_entries").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeleteChangelog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("changelog_entries").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
