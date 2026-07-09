// P22 content ops: fetch blog posts by month for the editorial calendar.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type CalendarPost = {
  id: string;
  slug: string;
  title: string;
  status: string;
  scheduled_at: string | null;
  published_at: string | null;
  author_id: string | null;
};

/** Fetches posts whose scheduled_at OR published_at falls within [start, end). */
export function useEditorialCalendar(rangeStart: Date, rangeEnd: Date) {
  const startIso = rangeStart.toISOString();
  const endIso = rangeEnd.toISOString();
  return useQuery({
    queryKey: ["editorial_calendar", startIso, endIso],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("blog_posts")
        .select("id, slug, title, status, scheduled_at, published_at, author_id")
        .or(
          `and(scheduled_at.gte.${startIso},scheduled_at.lt.${endIso}),and(published_at.gte.${startIso},published_at.lt.${endIso})`,
        )
        .order("scheduled_at", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as CalendarPost[];
    },
  });
}
