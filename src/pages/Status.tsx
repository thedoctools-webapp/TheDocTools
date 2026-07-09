import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle2, Clock, Activity } from "lucide-react";

type Snapshot = {
  generated_at: string;
  outbox: { pending: number; failed: number; dispatched_24h: number };
  events_24h: number;
  ai_runs_24h: number;
  rls_self_test: {
    name?: string;
    level?: string;
    message?: string;
    created_at?: string;
    meta?: { failures?: number; results?: Array<{ test: string; passed: boolean; detail: string }> };
  } | null;
};

const Status = () => {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase.rpc("get_public_status_snapshot");
      if (error) setError(error.message);
      else setSnapshot(data as unknown as Snapshot);
      setLoading(false);
    };
    load();
    const iv = setInterval(load, 60_000);
    return () => clearInterval(iv);
  }, []);

  const outboxHealthy = snapshot && snapshot.outbox.failed === 0 && snapshot.outbox.pending < 100;
  const rlsHealthy = snapshot?.rls_self_test?.level === "info" || snapshot?.rls_self_test === null;
  const overall = outboxHealthy && rlsHealthy;

  return (
    <>
      <Helmet>
        <title>System Status | DocTools</title>
        <meta name="description" content="Live operational status for DocTools: backend queue health, event throughput, and security self-test results." />
        <link rel="canonical" href="https://thedoctools.lovable.app/status" />
      </Helmet>
      <main className="container mx-auto max-w-4xl px-4 py-12">
        <header className="mb-8">
          <h1 className="font-heading text-4xl font-bold tracking-tight">System Status</h1>
          <p className="mt-2 text-muted-foreground">
            Live snapshot of DocTools backend health. Refreshes every 60 seconds.
          </p>
        </header>

        {loading && <p className="text-muted-foreground">Loading status...</p>}
        {error && (
          <Card className="border-destructive/40">
            <CardContent className="flex items-center gap-3 py-6">
              <AlertCircle className="h-5 w-5 text-destructive" />
              <span>Unable to load status: {error}</span>
            </CardContent>
          </Card>
        )}

        {snapshot && (
          <div className="space-y-6">
            <Card className={overall ? "border-success/40" : "border-warning/40"}>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  {overall ? (
                    <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="h-5 w-5 text-warning" aria-hidden="true" />
                  )}
                  {overall ? "All systems operational" : "Investigating"}
                </CardTitle>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  {new Date(snapshot.generated_at).toLocaleString()}
                </span>
              </CardHeader>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Activity className="h-4 w-4" /> Event Queue (Outbox)
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <Row label="Pending" value={snapshot.outbox.pending} warn={snapshot.outbox.pending > 100} />
                  <Row label="Failed" value={snapshot.outbox.failed} warn={snapshot.outbox.failed > 0} />
                  <Row label="Dispatched (24h)" value={snapshot.outbox.dispatched_24h} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Throughput (24h)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <Row label="Events recorded" value={snapshot.events_24h} />
                  <Row label="AI runs" value={snapshot.ai_runs_24h} />
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  Security Self-Test
                  {snapshot.rls_self_test?.level === "info" && (
                    <Badge variant="outline" className="border-success/40 text-success">passing</Badge>
                  )}
                  {snapshot.rls_self_test?.level === "error" && (
                    <Badge variant="destructive">failing</Badge>
                  )}
                  {!snapshot.rls_self_test && <Badge variant="outline">not yet run</Badge>}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {snapshot.rls_self_test ? (
                  <>
                    <p className="text-muted-foreground">
                      Last run {snapshot.rls_self_test.created_at ? new Date(snapshot.rls_self_test.created_at).toLocaleString() : "unknown"}
                    </p>
                    <ul className="space-y-1">
                      {(snapshot.rls_self_test.meta?.results ?? []).map((r) => (
                        <li key={r.test} className="flex items-center gap-2">
                          {r.passed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                          ) : (
                            <AlertCircle className="h-3.5 w-3.5 text-destructive" />
                          )}
                          <span className="font-mono text-xs">{r.test}</span>
                          <span className="text-muted-foreground text-xs">| {r.detail}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="text-muted-foreground">First scheduled run: Monday 04:00 UTC.</p>
                )}
              </CardContent>
            </Card>

            <p className="text-xs text-muted-foreground">
              This page only shows aggregate counts. No user data, filenames, or content are ever exposed.
            </p>
          </div>
        )}
      </main>
    </>
  );
};

const Row = ({ label, value, warn }: { label: string; value: number; warn?: boolean }) => (
  <div className="flex items-center justify-between">
    <span className="text-muted-foreground">{label}</span>
    <span className={warn ? "font-mono font-semibold text-warning" : "font-mono"}>{value}</span>
  </div>
);

export default Status;
