// Phase 4b: Customer portal | subscription management, payment method,
// invoices, and cancellation. Provider-neutral shell wired to the DB.
import { useState } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Link } from "react-router-dom";
import { AlertTriangle, CreditCard, Download, Receipt, RefreshCw, X, ExternalLink } from "lucide-react";
import { useMySubscription, useMyInvoices, formatMoney } from "@/hooks/useBilling";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { resolveDunning } from "@/lib/billing/dunning";
import { downloadInvoicePdf } from "@/lib/billing/invoicePdf";

export default function CustomerPortal() {
  const sub = useMySubscription();
  const invoices = useMyInvoices();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const dunning = resolveDunning(sub.data as any);

  const retryPayment = async () => {
    setBusy(true);
    try {
      const { error } = await supabase.from("subscriptions")
        .update({ status: "active" })
        .eq("id", (sub.data as any)?.id);
      if (error) throw error;
      toast.success("Payment retried (placeholder). Real provider will hand off here.");
      sub.refetch?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Retry failed");
    } finally { setBusy(false); }
  };

  const cancel = async () => {
    setBusy(true);
    try {
      const cancelAt = new Date();
      if (sub.data?.current_period_end) cancelAt.setTime(new Date(sub.data.current_period_end).getTime());
      const { error } = await supabase.from("subscriptions")
        .update({ cancel_at: cancelAt.toISOString(), cancel_at_period_end: true })
        .eq("id", (sub.data as any)?.id);
      if (error) throw error;
      toast.success("Cancellation scheduled");
      sub.refetch?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to cancel");
    } finally {
      setBusy(false);
      setConfirmCancel(false);
    }
  };

  const resume = async () => {
    setBusy(true);
    try {
      const { error } = await supabase.from("subscriptions")
        .update({ cancel_at: null, cancel_at_period_end: false })
        .eq("id", (sub.data as any)?.id);
      if (error) throw error;
      toast.success("Subscription resumed");
      sub.refetch?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to resume");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-background">
      <SEOHead title="Customer Portal | DocTools" description="Manage your subscription, payment method, and invoices." />
      <Header />
      <main className="container mx-auto px-4 py-10 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Customer portal</h1>
          <p className="text-muted-foreground mt-2">Update your plan, payment method, and billing details.</p>
        </div>

        {dunning.banner && (
          <Card className={`mb-6 border-l-4 ${dunning.state === "delinquent" ? "border-l-destructive" : "border-l-primary"}`}>
            <CardContent className="flex items-center justify-between gap-3 py-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className={`h-4 w-4 mt-0.5 ${dunning.state === "delinquent" ? "text-destructive" : "text-primary"}`} />
                <div>
                  <p className="text-sm font-medium">{dunning.banner}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">State: {dunning.state}</p>
                </div>
              </div>
              {dunning.cta && (
                <Button size="sm" variant={dunning.cta.variant} onClick={retryPayment} disabled={busy}>
                  {dunning.cta.label}
                </Button>
              )}
            </CardContent>
          </Card>
        )}


        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-4 w-4" /> Subscription
            </CardTitle>
            <CardDescription>Your active plan and renewal.</CardDescription>
          </CardHeader>
          <CardContent>
            {sub.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : sub.data ? (
              <div className="flex flex-wrap items-center gap-3">
                <Badge>{sub.data.status}</Badge>
                <span className="text-sm text-muted-foreground">Provider: {sub.data.provider}</span>
                {sub.data.current_period_end && (
                  <span className="text-sm text-muted-foreground">
                    Renews {new Date(sub.data.current_period_end).toLocaleDateString()}
                  </span>
                )}
                {sub.data.cancel_at ? (
                  <>
                    <Badge variant="secondary">Ends {new Date(sub.data.cancel_at).toLocaleDateString()}</Badge>
                    <Button size="sm" variant="outline" onClick={resume} disabled={busy}>
                      <RefreshCw className="h-3 w-3 mr-1" /> Resume
                    </Button>
                  </>
                ) : (
                  <Button size="sm" variant="destructive" onClick={() => setConfirmCancel(true)} disabled={busy}>
                    <X className="h-3 w-3 mr-1" /> Cancel
                  </Button>
                )}
                <Button size="sm" variant="outline" asChild>
                  <Link to="/pricing">Change plan</Link>
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">You are on the Free plan.</p>
                <Button asChild size="sm"><Link to="/pricing">Upgrade</Link></Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Payment method</CardTitle>
            <CardDescription>Managed by your payment provider.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              A secure payment method form appears here once billing is enabled.
              You'll be redirected to the payment provider to update your card.
            </p>
            <Button className="mt-3" size="sm" variant="outline" disabled>
              <CreditCard className="h-3 w-3 mr-1" /> Update card
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="h-4 w-4" /> Recent invoices
            </CardTitle>
            <CardDescription>Downloadable PDFs for each period.</CardDescription>
          </CardHeader>
          <CardContent>
            {invoices.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : !invoices.data?.length ? (
              <p className="text-sm text-muted-foreground">No invoices yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {invoices.data.slice(0, 8).map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between py-3">
                    <div>
                      <div className="font-medium text-sm">{inv.number ?? inv.id.slice(0, 8)}</div>
                      <div className="text-xs text-muted-foreground">
                        {inv.issued_at ? new Date(inv.issued_at).toLocaleDateString() : "—"}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm">{formatMoney(inv.amount_cents, inv.currency)}</span>
                      <Badge variant={inv.status === "paid" ? "default" : "secondary"}>{inv.status}</Badge>
                      <Button
                        size="sm"
                        variant="ghost"
                        title="Download PDF"
                        onClick={() => downloadInvoicePdf({ invoice: inv })}
                      >
                        <Download className="h-3 w-3" />
                      </Button>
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
                <div className="pt-3">
                  <Button asChild size="sm" variant="outline">
                    <Link to="/billing">View all invoices</Link>
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
      <Footer />

      <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel subscription?</AlertDialogTitle>
            <AlertDialogDescription>
              You'll keep access until the end of your current billing period. You can resume anytime before then.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Keep subscription</AlertDialogCancel>
            <AlertDialogAction onClick={cancel} disabled={busy}>Confirm cancel</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
