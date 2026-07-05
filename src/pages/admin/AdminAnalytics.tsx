import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";

type Point = { label: string; value: number };

function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

const DAYS = 14;

const AdminAnalytics = () => {
  const { user, loading: authLoading } = useAuth();
  const [pageViews, setPageViews] = useState<Point[]>([]);
  const [events, setEvents] = useState<Point[]>([]);
  const [tools, setTools] = useState<{ tool_name: string; usage_count: number }[]>([]);
  const [totals, setTotals] = useState({ views: 0, sessions: 0, events: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const since = new Date();
      since.setDate(since.getDate() - DAYS + 1);
      const sinceStr = ymd(since);

      const [pv, ev, tu] = await Promise.all([
        supabase
          .from("page_views_daily")
          .select("day, views, unique_sessions")
          .gte("day", sinceStr)
          .order("day"),
        supabase
          .from("events_daily")
          .select("day, count")
          .gte("day", sinceStr)
          .order("day"),
        supabase
          .from("tool_usage_daily")
          .select("tool_name, usage_count")
          .gte("day", sinceStr)
          .order("usage_count", { ascending: false })
          .limit(10),
      ]);
      if (cancelled) return;

      // roll up per day
      const pvByDay: Record<string, { views: number; sessions: number }> = {};
      (pv.data ?? []).forEach((r: any) => {
        const day = String(r.day);
        pvByDay[day] ??= { views: 0, sessions: 0 };
        pvByDay[day].views += Number(r.views ?? 0);
        pvByDay[day].sessions += Number(r.unique_sessions ?? 0);
      });
      const evByDay: Record<string, number> = {};
      (ev.data ?? []).forEach((r: any) => {
        const day = String(r.day);
        evByDay[day] = (evByDay[day] ?? 0) + Number(r.count ?? 0);
      });

      const days: string[] = [];
      for (let i = 0; i < DAYS; i++) {
        const d = new Date();
        d.setDate(d.getDate() - (DAYS - 1 - i));
        days.push(ymd(d));
      }
      const pvSeries = days.map((d) => ({
        label: d.slice(5),
        value: pvByDay[d]?.views ?? 0,
      }));
      const evSeries = days.map((d) => ({
        label: d.slice(5),
        value: evByDay[d] ?? 0,
      }));

      const totalViews = pvSeries.reduce((a, b) => a + b.value, 0);
      const totalSessions = Object.values(pvByDay).reduce((a, b) => a + b.sessions, 0);
      const totalEvents = evSeries.reduce((a, b) => a + b.value, 0);

      setPageViews(pvSeries);
      setEvents(evSeries);
      setTools(tu.data as any ?? []);
      setTotals({ views: totalViews, sessions: totalSessions, events: totalEvents });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1 py-10">
        <div className="container max-w-6xl space-y-8">
          <div>
            <h1 className="font-display text-3xl font-bold">Analytics</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Rollups for the last {DAYS} days. Refreshed hourly.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <KpiTile label="Page views" value={totals.views} loading={loading} />
            <KpiTile label="Unique sessions" value={totals.sessions} loading={loading} />
            <KpiTile label="Tracked events" value={totals.events} loading={loading} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <ChartCard title="Page views" series={pageViews} loading={loading} />
            <ChartCard title="Events" series={events} loading={loading} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top tools ({DAYS} days)</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-40 w-full" />
              ) : tools.length === 0 ? (
                <p className="text-sm text-muted-foreground">No tool usage recorded yet.</p>
              ) : (
                <ul className="divide-y">
                  {tools.map((t) => (
                    <li
                      key={t.tool_name}
                      className="flex items-center justify-between py-2 text-sm"
                    >
                      <span className="font-medium">{t.tool_name}</span>
                      <span className="text-muted-foreground">{t.usage_count.toLocaleString()}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
};

function KpiTile({ label, value, loading }: { label: string; value: number; loading: boolean }) {
  return (
    <Card>
      <CardContent className="p-6">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
        {loading ? (
          <Skeleton className="mt-2 h-8 w-24" />
        ) : (
          <p className="mt-2 font-display text-3xl font-bold">{value.toLocaleString()}</p>
        )}
      </CardContent>
    </Card>
  );
}

function ChartCard({
  title,
  series,
  loading,
}: {
  title: string;
  series: Point[];
  loading: boolean;
}) {
  const max = Math.max(1, ...series.map((p) => p.value));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <div className="flex h-40 items-end gap-1">
            {series.map((p) => (
              <div key={p.label} className="flex flex-1 flex-col items-center gap-1">
                <div
                  className="w-full rounded-t bg-primary/80"
                  style={{ height: `${(p.value / max) * 100}%`, minHeight: p.value ? 2 : 0 }}
                  title={`${p.label}: ${p.value}`}
                />
                <span className="text-[9px] text-muted-foreground">{p.label}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default AdminAnalytics;
