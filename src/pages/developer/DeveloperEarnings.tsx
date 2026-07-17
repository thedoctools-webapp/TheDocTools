// Developer earnings page. Shows marketplace payouts owed to the current user
// across all runs, grouped by status. Read-only; admins process payouts from
// /admin/payouts.
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Banknote, Clock, CheckCircle2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PageSkeleton from "@/components/PageSkeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

function money(cents: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format((cents || 0) / 100);
}

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-muted text-muted-foreground",
  approved: "bg-blue-500/15 text-blue-500",
  processing: "bg-amber-500/15 text-amber-500",
  paid: "bg-emerald-500/15 text-emerald-500",
  failed: "bg-destructive/15 text-destructive",
};

export default function DeveloperEarnings() {
  const { user } = useAuth();

  const { data: payouts, isLoading } = useQuery({
    queryKey: ["my-payouts", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("developer_payouts")
        .select("id, run_id, listing_id, amount_cents, currency, status, external_ref, paid_at, created_at")
        .eq("developer_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const totals = useMemo(() => {
    const rows = payouts ?? [];
    const sum = (fn: (s: string) => boolean) =>
      rows.filter((r) => fn(r.status)).reduce((s, r) => s + (r.amount_cents ?? 0), 0);
    return {
      lifetime: rows.reduce((s, r) => s + (r.amount_cents ?? 0), 0),
      paid: sum((s) => s === "paid"),
      pending: sum((s) => s === "pending" || s === "approved" || s === "processing"),
    };
  }, [payouts]);

  if (!user) {
    return (
      <div className="min-h-dvh bg-background flex flex-col">
        <Header />
        <main className="flex-1 container mx-auto px-4 py-10 max-w-3xl">
          <Card className="p-10 text-center">
            <p className="text-muted-foreground mb-4">Sign in to view your marketplace earnings.</p>
            <Link to="/login"><Button>Sign in</Button></Link>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-10 max-w-5xl">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 flex items-center gap-3">
            <Banknote className="h-8 w-8 text-primary" /> Earnings
          </h1>
          <p className="text-muted-foreground">
            Marketplace payouts owed to you. Runs are computed monthly by the platform team.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Lifetime</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{money(totals.lifetime)}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-1">
                <CheckCircle2 className="h-4 w-4" /> Paid out
              </CardTitle>
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">{money(totals.paid)}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-1">
                <Clock className="h-4 w-4" /> Pending
              </CardTitle>
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">{money(totals.pending)}</div></CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader><CardTitle>Payout history</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? (
              <PageSkeleton />
            ) : !payouts?.length ? (
              <p className="text-muted-foreground text-center py-10">
                No payouts yet. Once your marketplace listing generates paid installs, they will appear here.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Paid at</TableHead>
                    <TableHead>Reference</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payouts.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="text-muted-foreground">
                        {new Date(p.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="font-medium">{money(p.amount_cents, p.currency)}</TableCell>
                      <TableCell>
                        <Badge className={STATUS_STYLES[p.status] ?? ""}>{p.status}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {p.paid_at ? new Date(p.paid_at).toLocaleDateString() : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground font-mono text-xs">
                        {p.external_ref ?? "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <p className="text-xs text-muted-foreground mt-6">
          Payment provider integration (Stripe Connect) is not enabled. Payouts are currently processed manually by the platform team.
        </p>
      </main>
      <Footer />
    </div>
  );
}
