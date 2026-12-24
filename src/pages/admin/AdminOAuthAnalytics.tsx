import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Activity, AlertTriangle, KeyRound, ShieldCheck, BarChart3 } from "lucide-react";
import {
  LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

type UsageRow = {
  app_id: string;
  day: string;
  authorizations: number;
  token_exchanges: number;
  api_calls: number;
  errors: number;
};

type App = { id: string; name: string; client_id: string; status: string; owner_id: string };

export default function AdminOAuthAnalytics() {
  const { data: apps, isLoading: appsLoading } = useQuery({
    queryKey: ["admin-oauth-apps-all"],
    queryFn: async () => {
      return readAllRows<App>("oauth_apps", (lo, hi) =>
        (supabase as any)
          .from("oauth_apps")
          .select("id, name, client_id, status, owner_id")
          .order("id", { ascending: true })
          .range(lo, hi),
      );
    },
  });

  const { data: usage, isLoading: usageLoading } = useQuery({
    queryKey: ["admin-oauth-usage-30d"],
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - 30);
      // Every usage record of the 30 days is read in pages.
      return readAllRows<UsageRow>("oauth_app_usage_daily", (lo, hi) =>
        (supabase as any)
          .from("oauth_app_usage_daily")
          .select("app_id, day, authorizations, token_exchanges, api_calls, errors")
          .gte("day", since.toISOString().slice(0, 10))
          .order("day", { ascending: true })
          .order("app_id", { ascending: true })
          .range(lo, hi),
      );
    },
  });

  const { series, kpis, topApps } = useMemo(() => {
    const rows = usage ?? [];
    const dayMap = new Map<string, { authorizations: number; token_exchanges: number; api_calls: number; errors: number }>();
    const appMap = new Map<string, { api_calls: number; authorizations: number; errors: number }>();
    for (const r of rows) {
      const d = dayMap.get(r.day) ?? { authorizations: 0, token_exchanges: 0, api_calls: 0, errors: 0 };
      d.authorizations += r.authorizations;
      d.token_exchanges += r.token_exchanges;
      d.api_calls += r.api_calls;
      d.errors += r.errors;
      dayMap.set(r.day, d);

      const a = appMap.get(r.app_id) ?? { api_calls: 0, authorizations: 0, errors: 0 };
      a.api_calls += r.api_calls;
      a.authorizations += r.authorizations;
      a.errors += r.errors;
      appMap.set(r.app_id, a);
    }
    const days: any[] = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const v = dayMap.get(key) ?? { authorizations: 0, token_exchanges: 0, api_calls: 0, errors: 0 };
      days.push({ label: key.slice(5), ...v });
    }
    const totals = days.reduce(
      (acc, r) => ({
        authorizations: acc.authorizations + r.authorizations,
        token_exchanges: acc.token_exchanges + r.token_exchanges,
        api_calls: acc.api_calls + r.api_calls,
        errors: acc.errors + r.errors,
      }),
      { authorizations: 0, token_exchanges: 0, api_calls: 0, errors: 0 },
    );
    const top = Array.from(appMap.entries())
      .map(([app_id, v]) => ({ app_id, ...v }))
      .sort((a, b) => b.api_calls - a.api_calls)
      .slice(0, 10);
    return { series: days, kpis: totals, topApps: top };
  }, [usage]);

  const appById = useMemo(() => {
    const m = new Map<string, App>();
    for (const a of apps ?? []) m.set(a.id, a);
    return m;
  }, [apps]);

  const statusCounts = useMemo(() => {
    const c = { total: 0, active: 0, suspended: 0, revoked: 0 };
    for (const a of apps ?? []) {
      c.total++;
      if (a.status === "active") c.active++;
      else if (a.status === "suspended") c.suspended++;
      else if (a.status === "revoked") c.revoked++;
    }
    return c;
  }, [apps]);

  const errorRate = kpis.api_calls ? ((kpis.errors / kpis.api_calls) * 100).toFixed(2) : "0.00";
  const loading = appsLoading || usageLoading;

  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-semibold font-heading">OAuth fleet analytics</h1>
          <p className="text-sm text-muted-foreground">Aggregate activity across every registered OAuth app (last 30 days).</p>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <Stat icon={<KeyRound className="h-4 w-4" />} label="Registered apps" value={statusCounts.total} />
          <Stat icon={<ShieldCheck className="h-4 w-4" />} label="Active" value={statusCounts.active} />
          <Stat icon={<Activity className="h-4 w-4" />} label="API calls (30d)" value={kpis.api_calls} />
          <Stat
            icon={<AlertTriangle className="h-4 w-4" />}
            label="Error rate"
            value={`${errorRate}%`}
            valueClass={Number(errorRate) > 5 ? "text-destructive" : ""}
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Fleet activity over time</CardTitle>
            <CardDescription>Sum of all apps, per day.</CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            {loading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 11 }} />
                  <YAxis stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="authorizations" stroke="hsl(var(--primary))" dot={false} />
                  <Line type="monotone" dataKey="token_exchanges" stroke="hsl(var(--chart-2, 220 70% 60%))" dot={false} />
                  <Line type="monotone" dataKey="api_calls" stroke="hsl(var(--chart-3, 160 60% 45%))" dot={false} />
                  <Line type="monotone" dataKey="errors" stroke="hsl(var(--destructive))" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top apps by API calls (30d)</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-32 w-full" />
            ) : topApps.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">No usage recorded yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>App</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">API calls</TableHead>
                    <TableHead className="text-right">Authorizations</TableHead>
                    <TableHead className="text-right">Errors</TableHead>
                    <TableHead className="text-right">Error %</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topApps.map((row) => {
                    const app = appById.get(row.app_id);
                    const rate = row.api_calls ? ((row.errors / row.api_calls) * 100).toFixed(2) : "0.00";
                    return (
                      <TableRow key={row.app_id}>
                        <TableCell>
                          <div className="font-medium">{app?.name ?? row.app_id}</div>
                          {app && <div className="text-xs text-muted-foreground font-mono">{app.client_id}</div>}
                        </TableCell>
                        <TableCell>
                          {app ? (
                            <Badge variant={app.status === "active" ? "default" : app.status === "suspended" ? "secondary" : "destructive"}>
                              {app.status}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground text-xs">deleted</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">{row.api_calls.toLocaleString()}</TableCell>
                        <TableCell className="text-right">{row.authorizations.toLocaleString()}</TableCell>
                        <TableCell className="text-right">{row.errors.toLocaleString()}</TableCell>
                        <TableCell className={`text-right ${Number(rate) > 5 ? "text-destructive" : ""}`}>{rate}%</TableCell>
                        <TableCell className="text-right">
                          {app && (
                            <Button asChild size="sm" variant="ghost">
                              <Link to={`/developers/oauth-apps/${app.id}/analytics`}>
                                <BarChart3 className="h-4 w-4" />
                              </Link>
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}

function Stat({
  icon, label, value, valueClass = "",
}: { icon: React.ReactNode; label: string; value: React.ReactNode; valueClass?: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">{icon}{label}</div>
        <div className={`text-2xl font-semibold mt-2 ${valueClass}`}>{value}</div>
      </CardContent>
    </Card>
  );
}
