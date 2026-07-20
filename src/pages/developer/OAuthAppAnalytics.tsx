import { useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Activity, KeyRound, AlertTriangle, Users } from "lucide-react";
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

type Row = {
  day: string;
  authorizations: number;
  token_exchanges: number;
  api_calls: number;
  errors: number;
  active_users: number;
};

export default function OAuthAppAnalytics() {
  const { id } = useParams<{ id: string }>();

  const { data: app, isLoading: appLoading } = useQuery({
    queryKey: ["oauth-app", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("oauth_apps")
        .select("id, name, client_id, status, last_used_at, scopes, redirect_uris")
        .eq("id", id!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: usage, isLoading: usageLoading } = useQuery({
    queryKey: ["oauth-app-usage", id],
    enabled: !!id,
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - 30);
      const { data, error } = await supabase
        .from("oauth_app_usage_daily")
        .select("day, authorizations, token_exchanges, api_calls, errors, active_users")
        .eq("app_id", id!)
        .gte("day", since.toISOString().slice(0, 10))
        .order("day", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  const { series, totals } = useMemo(() => {
    const rows = usage ?? [];
    const days: Row[] = [];
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const existing = rows.find((r) => r.day === key);
      days.push(
        existing ?? {
          day: key,
          authorizations: 0,
          token_exchanges: 0,
          api_calls: 0,
          errors: 0,
          active_users: 0,
        },
      );
    }
    const t = days.reduce(
      (acc, r) => ({
        authorizations: acc.authorizations + r.authorizations,
        token_exchanges: acc.token_exchanges + r.token_exchanges,
        api_calls: acc.api_calls + r.api_calls,
        errors: acc.errors + r.errors,
        active_users: Math.max(acc.active_users, r.active_users),
      }),
      { authorizations: 0, token_exchanges: 0, api_calls: 0, errors: 0, active_users: 0 },
    );
    return {
      series: days.map((r) => ({ ...r, label: r.day.slice(5) })),
      totals: t,
    };
  }, [usage]);

  const errorRate = totals.api_calls
    ? ((totals.errors / totals.api_calls) * 100).toFixed(2)
    : "0.00";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8 space-y-6">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="sm">
            <Link to="/developers/oauth-apps">
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-semibold font-heading">
              {appLoading ? <Skeleton className="h-7 w-48" /> : app?.name ?? "App"}
            </h1>
            {app && (
              <p className="text-sm text-muted-foreground font-mono">
                {app.client_id}{" "}
                <Badge variant={app.status === "active" ? "default" : "secondary"} className="ml-2">
                  {app.status}
                </Badge>
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <StatCard icon={<KeyRound className="h-4 w-4" />} label="Authorizations (30d)" value={totals.authorizations} />
          <StatCard icon={<Activity className="h-4 w-4" />} label="API calls (30d)" value={totals.api_calls} />
          <StatCard icon={<Users className="h-4 w-4" />} label="Peak active users" value={totals.active_users} />
          <StatCard
            icon={<AlertTriangle className="h-4 w-4" />}
            label="Error rate"
            value={`${errorRate}%`}
            valueClass={Number(errorRate) > 5 ? "text-destructive" : ""}
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Usage over time</CardTitle>
            <CardDescription>Daily counters for the last 30 days.</CardDescription>
          </CardHeader>
          <CardContent className="h-80">
            {usageLoading ? (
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

        {app && (
          <Card>
            <CardHeader>
              <CardTitle>Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div>
                <span className="text-muted-foreground">Scopes: </span>
                {(app.scopes ?? []).map((s) => (
                  <Badge key={s} variant="outline" className="mr-1">
                    {s}
                  </Badge>
                ))}
              </div>
              <div>
                <span className="text-muted-foreground">Redirect URIs:</span>
                <ul className="mt-1 space-y-1 font-mono text-xs">
                  {(app.redirect_uris ?? []).map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
              </div>
              <div className="text-muted-foreground text-xs">
                Last used: {app.last_used_at ? new Date(app.last_used_at).toLocaleString() : "never"}
              </div>
            </CardContent>
          </Card>
        )}
      </main>
      <Footer />
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  valueClass = "",
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  valueClass?: string;
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {icon}
          {label}
        </div>
        <div className={`text-2xl font-semibold mt-2 ${valueClass}`}>{value}</div>
      </CardContent>
    </Card>
  );
}
