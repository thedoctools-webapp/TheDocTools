// D+180 | Growth loops admin | K-factor, referral velocity, viral coefficient.
import { Helmet } from "react-helmet-async";
import { useQuery } from "@tanstack/react-query";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, TrendingUp, Coins, Share2 } from "lucide-react";
import { useMemo } from "react";

interface Signup {
  id: string;
  code: string;
  referrer_id: string;
  referee_id: string;
  credits_granted: number;
  created_at: string;
}

function useGrowthMetrics() {
  return useQuery({
    queryKey: ["admin.growth"],
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * 24 * 3600_000).toISOString();
      // Codes and signups are read in pages so the sums cover every record.
      const [codes, signups, activeRes] = await Promise.all([
        readAllRows<{ user_id: string; uses: number | null; credits_earned: number | null }>("referral_codes", (lo, hi) =>
          (supabase as any).from("referral_codes").select("user_id, uses, credits_earned")
            .order("user_id", { ascending: true }).order("code", { ascending: true }).range(lo, hi)),
        readAllRows<Signup>("referral_signups", (lo, hi) =>
          (supabase as any)
            .from("referral_signups")
            .select("id, code, referrer_id, referee_id, credits_granted, created_at")
            .gte("created_at", since)
            .order("created_at", { ascending: false })
            .order("id", { ascending: true })
            .range(lo, hi)),
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .gte("created_at", since),
      ]);
      const activeUsers = activeRes.count ?? 0;
      const totalInvites = codes.reduce((n, c) => n + (c.uses || 0), 0);
      const invitesPerUser = codes.length ? totalInvites / codes.length : 0;
      const conversionRate = totalInvites ? signups.length / totalInvites : 0;
      const kFactor = invitesPerUser * conversionRate;
      const creditsPaid = codes.reduce((n, c) => n + Number(c.credits_earned || 0), 0);
      return { codes, signups, activeUsers, totalInvites, invitesPerUser, conversionRate, kFactor, creditsPaid };
    },
    staleTime: 60_000,
  });
}

export default function AdminGrowth() {
  const { data, isLoading } = useGrowthMetrics();

  const dailySeries = useMemo(() => {
    if (!data?.signups) return [] as { day: string; count: number }[];
    const buckets = new Map<string, number>();
    for (const s of data.signups) {
      const d = s.created_at.slice(0, 10);
      buckets.set(d, (buckets.get(d) || 0) + 1);
    }
    return Array.from(buckets.entries())
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([day, count]) => ({ day, count }));
  }, [data]);

  const maxDaily = Math.max(1, ...dailySeries.map((d) => d.count));

  const stats = [
    { label: "K-factor (30d)", value: (data?.kFactor ?? 0).toFixed(2), icon: TrendingUp, hint: "invites × conversion" },
    { label: "Referred signups", value: data?.signups.length ?? 0, icon: Users, hint: "last 30 days" },
    { label: "Invites sent", value: data?.totalInvites ?? 0, icon: Share2, hint: "code uses (all-time)" },
    { label: "Credits paid out", value: (data?.creditsPaid ?? 0).toFixed(0), icon: Coins, hint: "reward accrual" },
  ];

  return (
    <DashboardLayout>
      <Helmet>
        <title>Growth loops | Admin | DocTools</title>
      </Helmet>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Growth loops</h1>
          <p className="text-muted-foreground">Referral K-factor, invite velocity, viral coefficient.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          {stats.map((s) => (
            <Card key={s.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-xs font-medium text-muted-foreground">{s.label}</CardTitle>
                <s.icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-foreground">{isLoading ? "-" : s.value}</div>
                <p className="text-xs text-muted-foreground">{s.hint}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader><CardTitle className="text-base">Referred signups | last 30 days</CardTitle></CardHeader>
          <CardContent>
            {dailySeries.length === 0 ? (
              <p className="text-sm text-muted-foreground">No referrals yet.</p>
            ) : (
              <div className="flex h-40 items-end gap-1">
                {dailySeries.map((d) => (
                  <div key={d.day} className="flex-1" title={`${d.day}: ${d.count}`}>
                    <div
                      className="w-full rounded-t bg-primary/70"
                      style={{ height: `${(d.count / maxDaily) * 100}%` }}
                    />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Recent referrals</CardTitle></CardHeader>
          <CardContent>
            {(data?.signups.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground">No referrals yet.</p>
            ) : (
              <div className="space-y-2 text-sm">
                {data!.signups.slice(0, 20).map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded border bg-background px-3 py-2">
                    <span className="font-mono text-xs text-muted-foreground">{s.code}</span>
                    <span className="text-foreground">+{Number(s.credits_granted).toFixed(0)} credits</span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(s.created_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
