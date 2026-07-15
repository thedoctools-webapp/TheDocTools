// Admin page for developer marketplace payouts.
// Compute a payout run for a date range, review computed rows, and mark them paid.
// Payment provider (Stripe Connect / Paddle payouts) not wired yet — status is set manually.
import { useMemo, useState } from "react";
import { Banknote, Wallet } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import PageSkeleton from "@/components/PageSkeleton";
import {
  usePayoutRuns,
  usePayoutsForRun,
  useComputePayoutRun,
  useUpdatePayoutRun,
  useMarkPayoutPaid,
  type PayoutRun,
} from "@/hooks/useDeveloperPayouts";

function money(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format((cents || 0) / 100);
}

const RUN_STATUSES = ["draft", "approved", "processing", "paid", "failed"];

export default function PayoutsAdmin() {
  const { data: runs, isLoading } = usePayoutRuns();
  const compute = useComputePayoutRun();
  const updateRun = useUpdatePayoutRun();
  const markPaid = useMarkPayoutPaid();

  const [activeRun, setActiveRun] = useState<PayoutRun | null>(null);
  const [start, setStart] = useState<string>(() => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1);
    return d.toISOString().slice(0, 10);
  });
  const [end, setEnd] = useState<string>(() => {
    const d = new Date(); d.setDate(1);
    return d.toISOString().slice(0, 10);
  });

  const { data: payouts } = usePayoutsForRun(activeRun?.id ?? null);

  const totalPaid = useMemo(
    () => (payouts ?? []).filter(p => p.status === "paid").reduce((s, p) => s + p.amount_cents, 0),
    [payouts],
  );

  const onCompute = async () => {
    try {
      await compute.mutateAsync({
        start: new Date(start).toISOString(),
        end: new Date(end).toISOString(),
      });
      toast.success("Payout run computed");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to compute run");
    }
  };

  if (isLoading) return <PageSkeleton />;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-10 space-y-6">
        <div className="flex items-center gap-3">
          <Wallet className="h-6 w-6 text-primary" />
          <h1 className="text-3xl font-heading">Developer payouts</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Payment provider is not wired yet. Compute a run, review amounts, then mark payouts paid manually once you have processed them out-of-band.
        </p>

        <Card>
          <CardHeader><CardTitle>New payout run</CardTitle></CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            <div>
              <Label>Period start</Label>
              <Input type="date" value={start} onChange={e => setStart(e.target.value)} />
            </div>
            <div>
              <Label>Period end (exclusive)</Label>
              <Input type="date" value={end} onChange={e => setEnd(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button onClick={onCompute} disabled={compute.isPending} className="w-full">
                <Banknote className="h-4 w-4 mr-2" />
                {compute.isPending ? "Computing…" : "Compute run"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Payout runs</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {(runs ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">No runs yet.</p>
            )}
            {(runs ?? []).map(r => (
              <div key={r.id} className="flex flex-wrap items-center gap-3 border rounded-lg p-3">
                <div className="flex-1 min-w-[200px]">
                  <div className="font-medium">
                    {new Date(r.period_start).toLocaleDateString()} | {new Date(r.period_end).toLocaleDateString()}
                  </div>
                  <div className="text-xs text-muted-foreground">Total {money(r.totals_cents, r.currency)}</div>
                </div>
                <Select
                  value={r.status}
                  onValueChange={(v) => updateRun.mutate({ id: r.id, patch: { status: v } })}
                >
                  <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {RUN_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button size="sm" variant="outline" onClick={() => setActiveRun(r)}>View payouts</Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </main>
      <Footer />

      <Dialog open={!!activeRun} onOpenChange={(o) => !o && setActiveRun(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              Payouts | {activeRun && new Date(activeRun.period_start).toLocaleDateString()} to {activeRun && new Date(activeRun.period_end).toLocaleDateString()}
            </DialogTitle>
          </DialogHeader>
          <div className="text-xs text-muted-foreground">
            Total {money(activeRun?.totals_cents ?? 0, activeRun?.currency)} | Paid {money(totalPaid, activeRun?.currency)}
          </div>
          <div className="space-y-2 max-h-[50vh] overflow-y-auto">
            {(payouts ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">No payout rows in this run.</p>
            )}
            {(payouts ?? []).map(p => (
              <div key={p.id} className="flex items-center gap-3 border rounded-md p-2 text-sm">
                <code className="text-xs text-muted-foreground">{p.developer_id.slice(0, 8)}</code>
                <div className="flex-1">
                  <div>{money(p.amount_cents, p.currency)}</div>
                  {p.external_ref && <div className="text-xs text-muted-foreground">ref: {p.external_ref}</div>}
                </div>
                <Badge variant={p.status === "paid" ? "default" : "secondary"}>{p.status}</Badge>
                {p.status !== "paid" && (
                  <Button
                    size="sm"
                    onClick={() => {
                      const ref = prompt("External reference (optional):") || undefined;
                      markPaid.mutate({ id: p.id, externalRef: ref });
                    }}
                  >
                    Mark paid
                  </Button>
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActiveRun(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
