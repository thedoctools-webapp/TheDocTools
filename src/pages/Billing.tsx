// Wave 3: User billing dashboard | Subscription status, invoice history, coupon lookup.
import { useState } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "react-router-dom";
import { ExternalLink, Receipt, Tag } from "lucide-react";
import { useMySubscription, useMyInvoices, useValidateCoupon, formatMoney } from "@/hooks/useBilling";
import { toast } from "sonner";

function statusVariant(status: string): "default" | "secondary" | "destructive" {
  if (status === "active" || status === "trialing") return "default";
  if (status === "past_due" || status === "incomplete") return "destructive";
  return "secondary";
}

export default function Billing() {
  const sub = useMySubscription();
  const invoices = useMyInvoices();
  const validate = useValidateCoupon();
  const [couponInput, setCouponInput] = useState("");

  const onCheckCoupon = async () => {
    try {
      const result = await validate.mutateAsync(couponInput);
      const discount = result.percent_off
        ? `${result.percent_off}% off`
        : formatMoney(result.amount_off_cents ?? 0, result.currency ?? "USD") + " off";
      toast.success(`${result.code} is valid | ${discount}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Invalid coupon");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SEOHead title="Billing | DocTools" description="Manage your subscription, invoices, and billing details." />
      <Header />
      <main className="container mx-auto px-4 py-10 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Billing</h1>
          <p className="text-muted-foreground mt-2">Subscription, invoices, and coupons.</p>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Current subscription</CardTitle>
            <CardDescription>Your active plan and renewal details.</CardDescription>
          </CardHeader>
          <CardContent>
            {sub.isLoading ? (
              <Skeleton className="h-20 w-full" />
            ) : sub.data ? (
              <div className="flex flex-wrap items-center gap-4">
                <Badge variant={statusVariant(sub.data.status)}>{sub.data.status}</Badge>
                <span className="text-sm text-muted-foreground">Provider: {sub.data.provider}</span>
                {sub.data.current_period_end && (
                  <span className="text-sm text-muted-foreground">
                    Renews {new Date(sub.data.current_period_end).toLocaleDateString()}
                  </span>
                )}
                {sub.data.cancel_at && (
                  <Badge variant="secondary">Cancels {new Date(sub.data.cancel_at).toLocaleDateString()}</Badge>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-muted-foreground">You are on the Free plan.</p>
                <Button asChild size="sm">
                  <Link to="/pricing">Upgrade</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-4 w-4" /> Have a coupon?
            </CardTitle>
            <CardDescription>Check if a code is currently valid.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="COUPON CODE"
                className="uppercase"
              />
              <Button onClick={onCheckCoupon} disabled={validate.isPending}>
                Check
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="h-4 w-4" /> Invoices
            </CardTitle>
            <CardDescription>Your billing history.</CardDescription>
          </CardHeader>
          <CardContent>
            {invoices.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : !invoices.data || invoices.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">No invoices yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {invoices.data.map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between py-3 gap-4">
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {inv.number ?? inv.id.slice(0, 8)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {inv.issued_at ? new Date(inv.issued_at).toLocaleDateString() : "—"}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <span className="text-sm font-medium">{formatMoney(inv.amount_cents, inv.currency)}</span>
                      <Badge variant={inv.status === "paid" ? "default" : "secondary"}>{inv.status}</Badge>
                      {inv.hosted_url && (
                        <Button asChild size="sm" variant="ghost">
                          <a href={inv.hosted_url} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
