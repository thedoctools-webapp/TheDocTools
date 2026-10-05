// Real growth view: 30-day event volume from the daily rollups, the tools
// pulling traffic, and the experiments currently running.
import GrowthSearches from "@/components/dash/GrowthSearches";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, Panel, EmptyState, prettySlug } from "./dashUi";
import KpiCard from "@/components/app/KpiCard";
import { Megaphone, Users, MousePointerClick, FlaskConical } from "lucide-react";

const dayKey = (offset: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
};

const Growth = () => {
  const since = dayKey(30);

  const { data: daily = [] } = useQuery({
    queryKey: ["dash-growth-daily", since],
    queryFn: async () => {
      const { data } = await supabase
        .from("analytics_daily")
        .select("day, event_name, count, unique_users")
        .gte("day", since)
        .order("day", { ascending: false })
        .limit(1000);
      return data ?? [];
    },
  });

  const { data: tools = [] } = useQuery({
    queryKey: ["dash-growth-tools", since],
    queryFn: async () => {
      const { data } = await supabase
        .from("tool_usage_stats")
        .select("tool_slug, day, run_count, unique_users")
        .gte("day", since)
        .limit(2000);
      return data ?? [];
    },
  });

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

  const totals = useMemo(() => {
    const events = daily.reduce((s, r) => s + (r.count ?? 0), 0);
    const people = daily.reduce((s, r) => s + (r.unique_users ?? 0), 0);
    const runs = tools.reduce((s, r) => s + (r.run_count ?? 0), 0);
    return { events, people, runs };
  }, [daily, tools]);

  const topTools = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of tools) map.set(r.tool_slug, (map.get(r.tool_slug) ?? 0) + (r.run_count ?? 0));
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [tools]);

  const topEvents = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of daily) map.set(r.event_name, (map.get(r.event_name) ?? 0) + (r.count ?? 0));
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [daily]);

  const live = experiments.filter((e) => e.status === "running").length;

  return (
    <>
      <PageHeading title="Growth" description="Last 30 days of activity, tool demand and live tests." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Events (30d)" value={totals.events} icon={Megaphone} />
        <KpiCard label="People (30d)" value={totals.people} icon={Users} />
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
