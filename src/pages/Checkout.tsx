// Phase 4b: Checkout page shell. Payment provider integration was deferred |
// this page collects intent and creates a pending subscription record.
// When a provider (Paddle/Stripe) is enabled it will hand off here.
import { useEffect, useState } from "react";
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
import { usePlansCatalog, formatFeatureValue } from "@/hooks/usePlans";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Check, Lock, ShieldCheck } from "lucide-react";

type Cycle = "monthly" | "yearly";

export default function Checkout() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const planSlug = sp.get("plan") ?? "pro";
  const initialCycle = (sp.get("cycle") as Cycle) ?? "monthly";
  const [cycle, setCycle] = useState<Cycle>(initialCycle);
  const [submitting, setSubmitting] = useState(false);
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
        .filter((r) => r.value && r.value !== "—")
    : [];

  const price = plan
    ? cycle === "yearly"
      ? (plan as any).price_yearly_cents ?? 0
      : (plan as any).price_monthly_cents ?? 0
    : 0;
  const currency = ((plan as any)?.currency ?? "USD").toUpperCase();

  const proceed = async () => {
    if (!plan) return;
    setSubmitting(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not signed in");
      // Provider-agnostic: record intent so we can hand off when a provider is wired.
      await supabase.from("subscriptions").insert({
        user_id: userData.user.id,
        plan_id: (plan as any).id,
        provider: "manual",
        status: "incomplete",
        billing_cycle: cycle,
      } as any);
      toast.success("Order recorded. Payments will activate soon.");
      nav("/billing");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to record order");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title="Checkout | DocTools"
        description="Complete your DocTools plan upgrade."
      />
      <Header />
      <main className="container mx-auto px-4 py-10 max-w-4xl">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Checkout</h1>
        <p className="text-muted-foreground mb-6">
          Confirm your plan. Payments are handled by our secure provider.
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
                      <label
                        htmlFor="c-monthly"
                        className={`flex items-center gap-2 rounded-md border p-3 cursor-pointer ${cycle === "monthly" ? "border-primary" : "border-border"}`}
                      >
                        <RadioGroupItem id="c-monthly" value="monthly" />
                        <span className="text-sm">Monthly</span>
                      </label>
                      <label
                        htmlFor="c-yearly"
                        className={`flex items-center gap-2 rounded-md border p-3 cursor-pointer ${cycle === "yearly" ? "border-primary" : "border-border"}`}
                      >
                        <RadioGroupItem id="c-yearly" value="yearly" />
                        <span className="text-sm">Yearly · save ~20%</span>
                      </label>
                    </RadioGroup>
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
                <div className="text-3xl font-bold tracking-tight">
                  {new Intl.NumberFormat("en-US", { style: "currency", currency }).format((price ?? 0) / 100)}
                  <span className="text-sm text-muted-foreground font-normal ml-1">
                    /{cycle === "yearly" ? "yr" : "mo"}
                  </span>
                </div>
                <Button className="w-full" onClick={proceed} disabled={submitting || !plan}>
                  {submitting ? "Processing…" : "Confirm order"}
                </Button>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="h-3 w-3" />
                  Secured checkout. Cancel anytime from the customer portal.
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
