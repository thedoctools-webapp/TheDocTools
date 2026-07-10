import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FUNNEL_STEPS, type FunnelStep } from "@/lib/funnel";

interface DailyRow {
  name: string;
  day: string;
  count: number;
}

const STEP_LABELS: Record<FunnelStep, string> = {
  tool_open: "Tool opened",
  file_selected: "File selected",
  processing_started: "Processing started",
  processing_done: "Processing done",
  success_shown: "Success shown",
  download_clicked: "Download clicked",
  history_saved: "Saved to history",
  share_clicked: "Share clicked",
  favorited: "Favorited",
  signup_started: "Signup started",
  email_captured: "Email captured",
  search_performed: "Search performed",
  search_result_clicked: "Search result clicked",
  category_selected: "Category selected",
  pricing_viewed: "Pricing viewed",
  plan_selected: "Plan selected",
};

/**
 * /admin/funnel | product funnel dashboard reading events_daily.
 * Shows the last 14 days per step plus step-to-step conversion.
 */
export default function FunnelAdmin() {
  const [rows, setRows] = useState<DailyRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const since = new Date();
    since.setDate(since.getDate() - 14);
    const names = FUNNEL_STEPS.map((s) => `funnel:${s}`);
    supabase
      .from("events_daily")
      .select("name, day, count")
      .in("name", names)
      .gte("day", since.toISOString().slice(0, 10))
      .then(({ data }) => {
        setRows((data ?? []) as DailyRow[]);
        setLoading(false);
      });
  }, []);

  const totals = useMemo(() => {
    const t: Record<string, number> = {};
    for (const r of rows) t[r.name] = (t[r.name] ?? 0) + Number(r.count ?? 0);
    return t;
  }, [rows]);

  const top = totals[`funnel:${FUNNEL_STEPS[0]}`] || 0;

  return (
    <div className="bg-background min-h-dvh">
      <SEOHead title="Funnel | Admin" description="Product funnel dashboard" noindex />
      <Header />
      <main id="main" className="container mx-auto max-w-4xl px-4 py-10">
        <h1 className="mb-2 text-3xl font-bold">Product funnel</h1>
        <p className="text-muted-foreground mb-8 text-sm">
          Last 14 days, aggregated from events_daily.
        </p>

        {loading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {FUNNEL_STEPS.map((step) => {
              const key = `funnel:${step}`;
              const count = totals[key] ?? 0;
              const pct = top > 0 ? Math.round((count / top) * 100) : 0;
              return (
                <Card key={step}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">{STEP_LABELS[step]}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-semibold tabular-nums">
                      {count.toLocaleString()}
                    </div>
                    <div className="text-muted-foreground text-xs">
                      {pct}% of tool_open
                    </div>
                    <div className="bg-muted mt-2 h-1.5 overflow-hidden rounded">
                      <div
                        className="bg-primary h-full"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
