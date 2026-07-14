import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RefreshCw, TrendingUp, Users, Zap, AlertTriangle, Package } from "lucide-react";
import { useToolAnalytics, useRefreshToolMetrics } from "@/hooks/admin/useToolAnalytics";
import { useMarketplaceInstallAnalytics } from "@/hooks/admin/useMarketplaceInstallAnalytics";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";

export default function AdminAnalytics() {
  const [days, setDays] = useState(30);
  const { data, isLoading, error } = useToolAnalytics(days);
  const refresh = useRefreshToolMetrics();

  const totals = data?.totals;
  const successRatePct = totals ? Math.round(totals.successRate * 1000) / 10 : 0;

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <Helmet>
        <title>Tool Analytics | Admin | DocTools</title>
        <meta name="description" content="Daily rollup analytics for tool executions, credits, and reliability." />
      </Helmet>

      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold">Tool Analytics</h1>
          <p className="text-muted-foreground mt-1">Daily rollups of executions, latency, and credit usage.</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            onClick={() => refresh.mutate(days)}
            disabled={refresh.isPending}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${refresh.isPending ? "animate-spin" : ""}`} />
            Refresh rollup
          </Button>
        </div>
      </div>

      {error && (
        <Card className="mb-6 border-destructive">
          <CardContent className="pt-6 text-destructive">Failed to load analytics: {(error as Error).message}</CardContent>
        </Card>
      )}

      <Tabs defaultValue="tools" className="space-y-6">
        <TabsList>
          <TabsTrigger value="tools"><Zap className="h-4 w-4 mr-2" />Tools</TabsTrigger>
          <TabsTrigger value="marketplace"><Package className="h-4 w-4 mr-2" />Marketplace</TabsTrigger>
        </TabsList>

        <TabsContent value="tools" className="space-y-6">
          <div className="grid gap-4 md:grid-cols-4">
            <Kpi label="Executions" value={totals?.executions ?? 0} icon={<Zap className="h-4 w-4" />} loading={isLoading} />
            <Kpi label="Success rate" value={`${successRatePct}%`} icon={<TrendingUp className="h-4 w-4" />} loading={isLoading} />
            <Kpi label="Failures" value={totals?.failures ?? 0} icon={<AlertTriangle className="h-4 w-4" />} loading={isLoading} tone={totals && totals.failures > 0 ? "warn" : "default"} />
            <Kpi label="Credits consumed" value={totals?.credits ?? 0} icon={<Users className="h-4 w-4" />} loading={isLoading} />
          </div>

          <Card>
            <CardHeader><CardTitle>Executions over time</CardTitle></CardHeader>
            <CardContent className="h-72">
              {isLoading ? (
                <Skeleton className="h-full w-full" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data?.timeseries ?? []}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="executions" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="successes" stroke="hsl(var(--chart-2, 142 76% 36%))" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="failures" stroke="hsl(var(--destructive))" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Top tools</CardTitle></CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
                </div>
              ) : (data?.rows ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No rollup data yet. Click "Refresh rollup" to aggregate recent runs.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tool</TableHead>
                      <TableHead className="text-right">Executions</TableHead>
                      <TableHead className="text-right">Success</TableHead>
                      <TableHead className="text-right">Failures</TableHead>
                      <TableHead className="text-right">Unique users</TableHead>
                      <TableHead className="text-right">P95 latency</TableHead>
                      <TableHead className="text-right">Credits</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data!.rows.slice(0, 50).map((r) => (
                      <TableRow key={r.tool_id}>
                        <TableCell className="font-medium">{r.tool_title}</TableCell>
                        <TableCell className="text-right">{r.executions.toLocaleString()}</TableCell>
                        <TableCell className="text-right">{r.successes.toLocaleString()}</TableCell>
                        <TableCell className="text-right">{r.failures.toLocaleString()}</TableCell>
                        <TableCell className="text-right">{r.unique_users.toLocaleString()}</TableCell>
                        <TableCell className="text-right">{r.avg_p95_latency_ms} ms</TableCell>
                        <TableCell className="text-right">{r.credits_consumed.toLocaleString()}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="marketplace">
          <MarketplaceInstallsPanel days={days} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function MarketplaceInstallsPanel({ days }: { days: number }) {
  const { data, isLoading, error } = useMarketplaceInstallAnalytics(days);
  return (
    <div className="space-y-6">
      {error && (
        <Card className="border-destructive">
          <CardContent className="pt-6 text-destructive">Failed to load installs: {(error as Error).message}</CardContent>
        </Card>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        <Kpi label="Total installs" value={data?.totals.installs ?? 0} icon={<Package className="h-4 w-4" />} loading={isLoading} />
        <Kpi label="Listings installed" value={data?.totals.listings ?? 0} icon={<Zap className="h-4 w-4" />} loading={isLoading} />
        <Kpi label="Window" value={`${days} days`} icon={<TrendingUp className="h-4 w-4" />} loading={isLoading} />
      </div>

      <Card>
        <CardHeader><CardTitle>Installs over time</CardTitle></CardHeader>
        <CardContent className="h-72">
          {isLoading ? (
            <Skeleton className="h-full w-full" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.timeseries ?? []}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line type="monotone" dataKey="installs" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Top listings</CardTitle></CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : (data?.listings ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No installs in this window.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Listing</TableHead>
                  <TableHead className="text-right">Installs</TableHead>
                  <TableHead className="text-right">Unique workspaces</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data!.listings.slice(0, 50).map((r) => (
                  <TableRow key={r.listing_id}>
                    <TableCell className="font-medium">{r.title}</TableCell>
                    <TableCell className="text-right">{r.installs.toLocaleString()}</TableCell>
                    <TableCell className="text-right">{r.unique_workspaces.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Kpi({ label, value, icon, loading, tone = "default" }: {
  label: string; value: number | string; icon: React.ReactNode; loading?: boolean; tone?: "default" | "warn";
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-muted-foreground">{label}</span>
          <span className={tone === "warn" ? "text-destructive" : "text-muted-foreground"}>{icon}</span>
        </div>
        {loading ? <Skeleton className="h-8 w-24" /> : (
          <div className={`text-2xl font-bold ${tone === "warn" ? "text-destructive" : ""}`}>
            {typeof value === "number" ? value.toLocaleString() : value}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
