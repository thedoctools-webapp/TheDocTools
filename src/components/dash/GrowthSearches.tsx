// Top searches and searches that found nothing, from the last 30 days.
// "No results" queries are a direct list of tools people want but cannot find.
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Panel, EmptyState } from "@/pages/dash/dashUi";

const GrowthSearches = () => {
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const { data = [] } = useQuery({
    queryKey: ["dash-growth-searches", since],
    queryFn: async () => {
      const { data } = await supabase
        .from("search_query_log")
        .select("query_text, results_count")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(5000);
      return data ?? [];
    },
  });

  const { top, empty } = useMemo(() => {
    const all = new Map<string, number>();
    const none = new Map<string, number>();
    for (const r of data) {
      const q = (r.query_text ?? "").trim().toLowerCase();
      if (!q) continue;
      all.set(q, (all.get(q) ?? 0) + 1);
      if ((r.results_count ?? 0) === 0) none.set(q, (none.get(q) ?? 0) + 1);
    }
    const sort = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    return { top: sort(all), empty: sort(none) };
  }, [data]);

  const List = ({ rows, hint }: { rows: [string, number][]; hint: string }) =>
    rows.length === 0 ? (
      <EmptyState title="Nothing recorded yet" hint={hint} />
    ) : (
      <ul className="divide-y">
        {rows.map(([q, n]) => (
          <li key={q} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="truncate font-mono text-foreground">{q}</span>
            <span className="tabular-nums text-muted-foreground">{n.toLocaleString()}</span>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <Panel title="Top searches (30d)">
        <List rows={top} hint="Searches appear as people use the search box." />
      </Panel>
      <Panel title="Searches with no results">
        <List rows={empty} hint="Good news: every search found a tool." />
      </Panel>
    </div>
  );
};

export default GrowthSearches;
