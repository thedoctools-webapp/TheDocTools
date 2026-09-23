// Phase 4 | Aggregate, anonymous analytics. No per-user file data exists to show.
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { PageHeading, Panel, EmptyState, prettySlug } from "../dashUi";

const AdminAnalytics = () => {
  const { data: usage = [] } = useQuery({
    queryKey: ["admin-usage"],
    queryFn: async () => {
      const from = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
      const { data } = await supabase
        .from("tool_usage_stats")
        .select("tool_slug, day, run_count")
        .gte("day", from);
      return data ?? [];
    },
  });

  const { data: signups = [] } = useQuery({
    queryKey: ["admin-signups"],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("created_at")
        .gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString());
      return data ?? [];
    },
  });

  const topTools = useMemo(() => {
    const totals = new Map<string, number>();
    usage.forEach((u) => totals.set(u.tool_slug, (totals.get(u.tool_slug) ?? 0) + Number(u.run_count)));
    return Array.from(totals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([slug, runs]) => ({ name: prettySlug(slug), runs }));
  }, [usage]);

  const signupSeries = useMemo(() => {
    const byDay = new Map<string, number>();
    signups.forEach((s) => {
      const d = new Date(s.created_at).toISOString().slice(0, 10);
      byDay.set(d, (byDay.get(d) ?? 0) + 1);
    });
    return Array.from(byDay.entries())
      .sort()
      .map(([day, signups]) => ({ day: day.slice(5), signups }));
  }, [signups]);

  return (
    <>
      <PageHeading title="Analytics" description="Last 30 days. Aggregate and anonymous." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Signups over time">
          {signupSeries.length === 0 ? (
            <EmptyState title="No signups in this period" />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={signupSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="signups" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel title="Top 10 tools by runs">
          {topTools.length === 0 ? (
            <EmptyState
              title="No run counters yet"
              hint="Counters fill in as people use the tools."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topTools}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" hide />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="runs" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
};

export default AdminAnalytics;
