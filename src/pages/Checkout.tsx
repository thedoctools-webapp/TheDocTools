// Phase 4b: Checkout page | placeholder payment flow. Collects intent, applies
// a coupon, records a "paid" subscription + invoice locally so the rest of the
// billing UX (portal, invoices, dunning) can be exercised end-to-end. Swap the
// mockCharge() call for a real Stripe/Paddle checkout session when ready.
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { usePlansCatalog, formatFeatureValue } from "@/hooks/usePlans";
import { useValidateCoupon } from "@/hooks/useBilling";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Check, Lock, ShieldCheck, TicketPercent, X } from "lucide-react";

type Cycle = "monthly" | "yearly";
type AppliedCoupon = {
  code: string;
  percent_off: number | null;
  amount_off_cents: number | null;
  currency: string | null;
};

function computeDiscount(subtotal: number, coupon: AppliedCoupon | null): number {
  if (!coupon) return 0;
  if (coupon.percent_off) return Math.round((subtotal * coupon.percent_off) / 100);
  if (coupon.amount_off_cents) return Math.min(subtotal, coupon.amount_off_cents);
  return 0;
}

export default function Checkout() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const planSlug = sp.get("plan") ?? "pro";
  const initialCycle = (sp.get("cycle") as Cycle) ?? "monthly";
  const [cycle, setCycle] = useState<Cycle>(initialCycle);
  const [submitting, setSubmitting] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const validate = useValidateCoupon();
  const { plans, features, planFeatures, loading } = usePlansCatalog();
  const plan = plans.find((p) => (p as any).slug === planSlug || (p as any).id === planSlug);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) nav(`/auth?redirect=/checkout?plan=${planSlug}&cycle=${cycle}`);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const highlights = plan
    ? features
        .slice(0, 6)
        .map((f) => ({
          feature: f,
          value: formatFeatureValue(
            f,
            planFeatures.find((pf) => pf.plan_id === (plan as any).id && pf.feature_id === (f as any).id),
          ),
        }))
        .filter((r) => r.value && r.value !== "-")
    : [];

  const subtotal = plan
    ? cycle === "yearly"
      ? (plan as any).price_yearly_cents ?? 0
      : (plan as any).price_monthly_cents ?? 0
    : 0;
  const currency = ((plan as any)?.currency ?? "USD").toUpperCase();
  const discount = useMemo(() => computeDiscount(subtotal, coupon), [subtotal, coupon]);
  const total = Math.max(0, subtotal - discount);
  const fmt = (c: number) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(c / 100);

  const applyCoupon = async () => {
    try {
      const c = await validate.mutateAsync(couponInput);
      setCoupon({
        code: c.code,
        percent_off: c.percent_off ?? null,
        amount_off_cents: c.amount_off_cents ?? null,
        currency: c.currency ?? null,
      });
      toast.success(`Coupon ${c.code} applied`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Invalid coupon");
    }
  };

  const proceed = async () => {
    if (!plan) return;
    setSubmitting(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not signed in");

      // Placeholder charge: simulate provider redirect + success. Replace with
      // a real Stripe/Paddle checkout session hand-off when a provider is wired.
      const now = new Date();
      const periodEnd = new Date(now);
      if (cycle === "yearly") periodEnd.setFullYear(periodEnd.getFullYear() + 1);
      else periodEnd.setMonth(periodEnd.getMonth() + 1);

      const { data: subRow, error: subErr } = await supabase
        .from("subscriptions")
        .insert({
          user_id: userData.user.id,
          plan_id: (plan as any).id,
          provider: "placeholder",
          status: "active",
          billing_cycle: cycle,
          current_period_end: periodEnd.toISOString(),
        } as any)
        .select("id")
        .maybeSingle();
      if (subErr) throw subErr;

      // Persist a matching paid invoice so the portal/invoices page has data.
      await supabase.from("invoices").insert({
        user_id: userData.user.id,
        subscription_id: subRow?.id ?? null,
        amount_cents: total,
        currency,
        status: "paid",
        number: `INV-${Date.now().toString(36).toUpperCase()}`,
        issued_at: now.toISOString(),
        paid_at: now.toISOString(),
      } as any);

      // Best-effort coupon redemption counter bump.
      if (coupon) {
        await supabase.rpc("increment_coupon_redemption" as any, { _code: coupon.code }).then(
          () => {},
          () => {},
        );
      }

      toast.success("Payment simulated. Your plan is active.");
      nav("/settings/portal");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to record order");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SEOHead title="Checkout | DocTools" description="Complete your DocTools plan upgrade." />
      <Header />
      <main className="container mx-auto px-4 py-10 max-w-4xl">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Checkout</h1>
        <p className="text-muted-foreground mb-6">
          This is a placeholder checkout. No card is charged | activation is recorded locally.
        </p>

        <div className="grid gap-6 md:grid-cols-[1fr,360px]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-4 w-4" /> Order summary
              </CardTitle>
              <CardDescription>Review what you're upgrading to.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {loading || !plan ? (
                <Skeleton className="h-24 w-full" />
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{(plan as any).name}</p>
                      <p className="text-sm text-muted-foreground">
                        {(plan as any).tagline ?? "Everything you need to work faster."}
                      </p>
                    </div>
                    <Badge>{planSlug}</Badge>
                  </div>

                  <div>
                    <Label className="text-sm mb-2 block">Billing cycle</Label>
                    <RadioGroup value={cycle} onValueChange={(v) => setCycle(v as Cycle)} className="grid grid-cols-2 gap-2">
                      <label htmlFor="c-monthly" className={`flex items-center gap-2 rounded-md border p-3 cursor-pointer ${cycle === "monthly" ? "border-primary" : "border-border"}`}>
                        <RadioGroupItem id="c-monthly" value="monthly" />
                        <span className="text-sm">Monthly</span>
                      </label>
                      <label htmlFor="c-yearly" className={`flex items-center gap-2 rounded-md border p-3 cursor-pointer ${cycle === "yearly" ? "border-primary" : "border-border"}`}>
                        <RadioGroupItem id="c-yearly" value="yearly" />
                        <span className="text-sm">Yearly | save ~20%</span>
                      </label>
                    </RadioGroup>
                  </div>

                  <div>
                    <Label className="text-sm mb-2 block flex items-center gap-1">
                      <TicketPercent className="h-3 w-3" /> Coupon
                    </Label>
                    {coupon ? (
                      <div className="flex items-center justify-between rounded-md border border-primary/40 bg-primary/5 px-3 py-2">
                        <div className="text-sm">
                          <span className="font-medium">{coupon.code}</span>
                          <span className="text-muted-foreground ml-2">
                            {coupon.percent_off ? `-${coupon.percent_off}%` : coupon.amount_off_cents ? `-${fmt(coupon.amount_off_cents)}` : ""}
                          </span>
                        </div>
                        <Button size="sm" variant="ghost" onClick={() => setCoupon(null)}>
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Input value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Enter code" className="uppercase" />
                        <Button variant="outline" onClick={applyCoupon} disabled={validate.isPending || !couponInput.trim()}>
                          Apply
                        </Button>
                      </div>
                    )}
                  </div>

                  {highlights.length > 0 && (
                    <div>
                      <p className="text-sm font-medium mb-2">What's included</p>
                      <ul className="space-y-1.5">
                        {highlights.map((h, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm">
                            <Check className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                            <span><span className="text-muted-foreground">{(h.feature as any).name}:</span> {h.value}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Total due</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>{fmt(subtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-primary">
                      <span>Discount ({coupon?.code})</span>
                      <span>-{fmt(discount)}</span>
                    </div>
                  )}
                </div>
                <div className="text-3xl font-bold tracking-tight">
                  {fmt(total)}
                  <span className="text-sm text-muted-foreground font-normal ml-1">
                    /{cycle === "yearly" ? "yr" : "mo"}
                  </span>
                </div>
                <Button className="w-full" onClick={proceed} disabled={submitting || !plan}>
                  {submitting ? "Processing..." : "Confirm order"}
                </Button>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="h-3 w-3" />
                  Placeholder checkout | payment provider not yet enabled.
                </div>
              </CardContent>
            </Card>
            <p className="text-xs text-muted-foreground">
              Not ready? <Link to="/pricing" className="underline">Compare plans</Link> or{" "}
              <Link to="/billing" className="underline">visit billing</Link>.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
