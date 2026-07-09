// Workspace team billing: seat-based subscription overview. Reads from
// workspace_subscriptions + plans. Provider actions link to /dashboard/billing
// or contact-sales | actual Stripe wiring is scoped for a later phase.
import { useEffect, useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/hooks/useWorkspace";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { CreditCard, Users, ExternalLink, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

interface Sub {
  id: string;
  plan_id: string | null;
  seat_count: number | null;
  seats_used: number | null;
  status: string;
  provider: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean | null;
}

interface Plan {
  id: string;
  name: string;
  price_cents: number | null;
  currency: string | null;
  interval: string | null;
}

export default function TeamBilling() {
  const { user, loading: authLoading } = useAuth();
  const { workspace, members, loading: wsLoading } = useWorkspace();
  const [sub, setSub] = useState<Sub | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!workspace) return;
    (async () => {
      const [{ data: s }, { data: p }] = await Promise.all([
        supabase
          .from("workspace_subscriptions")
          .select("id, plan_id, seat_count, seats_used, status, provider, current_period_start, current_period_end, cancel_at_period_end")
          .eq("workspace_id", workspace.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase.from("plans").select("id, name, price_cents, currency, interval").eq("is_active", true).order("price_cents"),
      ]);
      setSub((s as Sub) ?? null);
      setPlans((p as Plan[]) ?? []);
      setLoading(false);
    })();
  }, [workspace]);

  const activeMembers = members.filter((m) => m.status === "active").length;
  const plan = plans.find((p) => p.id === sub?.plan_id);
  const seatCount = sub?.seat_count ?? 0;
  const seatsUsed = sub?.seats_used ?? activeMembers;
  const seatPct = seatCount > 0 ? Math.min(100, (seatsUsed / seatCount) * 100) : 0;
  const nearLimit = seatCount > 0 && seatsUsed >= seatCount;

  if (authLoading) return null;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-10">
        <div className="container max-w-4xl space-y-6">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-2">
              <CreditCard className="h-7 w-7 text-primary" /> Team billing
            </h1>
            <p className="text-muted-foreground mt-1">
              Seats, plan, and renewal for {workspace?.name ?? "your workspace"}.
            </p>
          </div>

          {loading || wsLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-40" />
              <Skeleton className="h-40" />
            </div>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">Current plan</CardTitle>
                      <Badge variant={sub?.status === "active" ? "default" : "secondary"}>
                        {sub?.status ?? "free"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div>
                      <div className="text-2xl font-bold">{plan?.name ?? "Free"}</div>
                      {plan?.price_cents != null && (
                        <div className="text-sm text-muted-foreground">
                          ${(plan.price_cents / 100).toFixed(2)} {plan.currency?.toUpperCase() ?? "USD"} / {plan.interval ?? "month"}
                        </div>
                      )}
                    </div>
                    {sub?.current_period_end && (
                      <div className="text-xs text-muted-foreground">
                        Renews {new Date(sub.current_period_end).toLocaleDateString()}
                        {sub.cancel_at_period_end && " | cancels at period end"}
                      </div>
                    )}
                    <div className="flex gap-2 flex-wrap">
                      <Button asChild size="sm" variant="outline">
                        <Link to="/dashboard/billing">Manage billing</Link>
                      </Button>
                      <Button asChild size="sm" variant="ghost">
                        <Link to="/contact-sales">Contact sales <ExternalLink className="ml-1 h-3 w-3" /></Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base flex items-center gap-2">
                        <Users className="h-4 w-4" /> Seats
                      </CardTitle>
                      {nearLimit && (
                        <Badge variant="destructive" className="gap-1">
                          <AlertTriangle className="h-3 w-3" /> at limit
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div>
                      <div className="text-2xl font-bold">
                        {seatsUsed} <span className="text-sm text-muted-foreground font-normal">/ {seatCount || "unlimited"}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {activeMembers} active {activeMembers === 1 ? "member" : "members"}
                      </div>
                    </div>
                    {seatCount > 0 && <Progress value={seatPct} className="h-2" />}
                    <Button asChild size="sm" variant="outline">
                      <Link to="/dashboard/team">Manage team</Link>
                    </Button>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Available team plans</CardTitle>
                  <CardDescription>Prices are per seat, per {plans[0]?.interval ?? "month"}.</CardDescription>
                </CardHeader>
                <CardContent>
                  {plans.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No paid plans configured yet.</p>
                  ) : (
                    <ul className="divide-y">
                      {plans.map((p) => (
                        <li key={p.id} className="py-3 flex items-center justify-between">
                          <div>
                            <div className="font-medium">{p.name}</div>
                            <div className="text-xs text-muted-foreground">
                              {p.price_cents != null
                                ? `$${(p.price_cents / 100).toFixed(2)} ${(p.currency ?? "usd").toUpperCase()} / ${p.interval ?? "month"}`
                                : "Custom"}
                            </div>
                          </div>
                          {p.id === sub?.plan_id ? (
                            <Badge>current</Badge>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => toast.info("Team upgrades roll out with checkout wiring.")}>
                              Choose
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
