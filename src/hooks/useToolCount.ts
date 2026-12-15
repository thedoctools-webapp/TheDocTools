// The catalogue table is the single source of truth for the public tool count.
// No page hardcodes a number: they read this. If the database is briefly
// unreachable, the local registry count is used so the page never shows a gap.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useToolCount(fallback = 0) {
  const { data } = useQuery({
    queryKey: ["public-tool-count"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("tools")
        .select("*", { count: "exact", head: true })
        .is("deleted_at", null)
        .eq("status", "published");
      if (error) return fallback;
      return count ?? fallback;
    },
    staleTime: 10 * 60 * 1000,
  });
  return data ?? fallback;
}
