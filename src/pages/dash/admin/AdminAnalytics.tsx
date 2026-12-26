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
import { readAllRows } from "@/lib/accountExport";
import { signupsByDay, topToolsByRuns } from "@/lib/adminTotals";
import { PageHeading, Panel, EmptyState, prettySlug } from "../dashUi";
import ProductAnalyticsSummary from "@/components/ProductAnalyticsSummary";

const AdminAnalytics = () => {
  const usageQuery = useQuery({
    queryKey: ["admin-usage"],
    queryFn: () => {
      const from = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
      return readAllRows<{ tool_slug: string; run_count: number }>("tool_usage_stats", (lo, hi) =>
        supabase
          .from("tool_usage_stats")
          .select("tool_slug, run_count")
          .gte("day", from)
          .order("day", { ascending: true })
          .order("tool_slug", { ascending: true })
          .range(lo, hi),
      );
    },
  });

  const signupQuery = useQuery({
    queryKey: ["admin-signups"],
    queryFn: () => {
      const from = new Date(Date.now() - 30 * 864e5).toISOString();
      return readAllRows<{ created_at: string }>("profiles", (lo, hi) =>
        supabase
          .from("profiles")
          .select("created_at")
          .gte("created_at", from)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(lo, hi),
      );
    },
  });

  const topTools = useMemo(
    () => topToolsByRuns(usageQuery.data ?? []).map(([slug, runs]) => ({ name: prettySlug(slug), runs })),
    [usageQuery.data],
  );

  const signupSeries = useMemo(
    () => signupsByDay(signupQuery.data ?? []).map(([day, signups]) => ({ day: day.slice(5), signups })),
    [signupQuery.data],
  );

  return (
    <>
      <PageHeading title="Analytics" description="Last 30 days. Aggregate and anonymous." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Signups over time">
          {signupQuery.isError ? (
            <EmptyState title="Signups could not be loaded" hint="No figure is shown because the read was incomplete." />
          ) : signupQuery.isLoading ? null : signupSeries.length === 0 ? (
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
          {usageQuery.isError ? (
            <EmptyState title="Run counters could not be loaded" hint="No figure is shown because the read was incomplete." />
          ) : usageQuery.isLoading ? null : topTools.length === 0 ? (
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
      <ProductAnalyticsSummary />
    </>
  );
};

export default AdminAnalytics;
