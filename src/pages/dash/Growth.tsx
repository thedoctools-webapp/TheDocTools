// Real growth view: 30-day event volume from the daily rollups, the tools
// pulling traffic, and the experiments currently running.
import GrowthSearches from "@/components/dash/GrowthSearches";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, Panel, EmptyState, prettySlug } from "./dashUi";
import { readAllRows } from "@/lib/accountExport";
import { eventTotals, topToolsByRuns } from "@/lib/adminTotals";
import KpiCard from "@/components/app/KpiCard";
import { Megaphone, Users, MousePointerClick, FlaskConical } from "lucide-react";

const dayKey = (offset: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
};

const Growth = () => {
  const since = dayKey(30);

  // Totals are summed over every row of the period, read in pages.
  const dailyQuery = useQuery({
    queryKey: ["dash-growth-daily", since],
    queryFn: () =>
      readAllRows<{ event_name: string; count: number; unique_users: number }>("analytics_daily", (lo, hi) =>
        supabase
          .from("analytics_daily")
          .select("event_name, count, unique_users")
          .gte("day", since)
          .order("day", { ascending: false })
          .order("event_name", { ascending: true })
          .range(lo, hi),
      ),
  });

  const toolsQuery = useQuery({
    queryKey: ["dash-growth-tools", since],
    queryFn: () =>
      readAllRows<{ tool_slug: string; run_count: number }>("tool_usage_stats", (lo, hi) =>
        supabase
          .from("tool_usage_stats")
          .select("tool_slug, run_count")
          .gte("day", since)
          .order("day", { ascending: true })
          .order("tool_slug", { ascending: true })
          .range(lo, hi),
      ),
  });
  const daily = dailyQuery.data;
  const tools = toolsQuery.data;

  const { data: experiments = [] } = useQuery({
    queryKey: ["dash-growth-experiments"],
    queryFn: async () => {
      const { data } = await supabase
        .from("experiments")
        .select("id, key, name, status, primary_metric, start_at, end_at")
        .order("created_at", { ascending: false })
        .limit(25);
      return data ?? [];
    },
  });

  const eventSums = useMemo(() => (daily ? eventTotals(daily) : null), [daily]);
  const topEvents = eventSums?.topEvents ?? [];
  const topTools = useMemo(() => topToolsByRuns(tools ?? []), [tools]);
  // A figure is shown only when its whole list was read.
  const pending = (failed: boolean) => (failed ? "Unavailable" : "-");
  const totals = {
    events: eventSums ? eventSums.events : pending(dailyQuery.isError),
    people: eventSums ? eventSums.userDays : pending(dailyQuery.isError),
    runs: tools ? tools.reduce((s, r) => s + Number(r.run_count ?? 0), 0) : pending(toolsQuery.isError),
  };

  // Exact count of running experiments; the list below shows only the newest 25.
  const liveQuery = useQuery({
    queryKey: ["dash-growth-live-experiments"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("experiments")
        .select("id", { count: "exact", head: true })
        .eq("status", "running");
      if (error) throw error;
      return count ?? 0;
    },
  });
  const live = liveQuery.data ?? pending(liveQuery.isError);

  return (
    <>
      <PageHeading title="Growth" description="Last 30 days of activity, tool demand and live tests." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Events (30d)" value={totals.events} icon={Megaphone} />
        <KpiCard label="Daily people, summed (30d)" value={totals.people} icon={Users} />
        <KpiCard label="Tool runs (30d)" value={totals.runs} icon={MousePointerClick} />
        <KpiCard label="Live experiments" value={live} icon={FlaskConical} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Most used tools">
          {topTools.length === 0 ? (
            <EmptyState title="No tool runs recorded yet" hint="Counts appear as people use the tools." />
          ) : (
            <ul className="divide-y">
              {topTools.map(([slug, count]) => (
                <li key={slug} className="flex items-center justify-between py-2 text-sm">
                  <span className="truncate text-foreground">{prettySlug(slug)}</span>
                  <span className="tabular-nums text-muted-foreground">{count.toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Top events">
          {topEvents.length === 0 ? (
            <EmptyState title="No events yet" hint="Registered events roll up here every day." />
          ) : (
            <ul className="divide-y">
              {topEvents.map(([name, count]) => (
                <li key={name} className="flex items-center justify-between py-2 text-sm">
                  <span className="truncate text-foreground">{name}</span>
                  <span className="tabular-nums text-muted-foreground">{count.toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4">
        <Panel title="Experiments">
          {experiments.length === 0 ? (
            <EmptyState title="No experiments defined" hint="Create one to start splitting traffic." />
          ) : (
            <ul className="divide-y">
              {experiments.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <div className="min-w-0">
                    <span className="truncate font-medium text-foreground">{e.name || e.key}</span>
                    <p className="text-xs text-muted-foreground">
                      {e.primary_metric ? `Goal: ${e.primary_metric}` : "No goal set"}
                    </p>
                  </div>
                  <Badge variant={e.status === "running" ? "default" : "outline"}>
                    {prettySlug(e.status ?? "draft")}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <GrowthSearches />
    </>
  );
};

export default Growth;
