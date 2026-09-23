// Recovery screen for admins locked out of their authenticator app.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LifeBuoy, Loader2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const AccountRecovery = () => {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const redeem = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("mfa-recovery", {
      body: { code: code.trim() },
    });
    setBusy(false);
    const message = (data as { error?: string } | null)?.error;
    if (error || message) {
      toast.error("Could not use that code", { description: message ?? error?.message });
      return;
    }
    toast.success("Recovery accepted", {
      description: "Your old authenticator was removed. Set up a new one now.",
    });
    navigate("/settings/two-factor", { replace: true });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead
        title="Account recovery | DocTools"
        description="Use a recovery code to regain access to your DocTools account."
        noindex
      />
      <Header />
      <main id="main" className="container max-w-2xl flex-1 py-10">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
          Account recovery
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Lost the phone with your authenticator app? Enter one of the recovery codes you saved.
          It removes the old authenticator so you can set up a new one.
        </p>

        <div className="steel-bay mt-6 rounded-2xl p-5 sm:p-6">
          <p className="flex items-center gap-2 text-sm font-medium text-foreground">
            <LifeBuoy className="h-4 w-4 text-primary" aria-hidden="true" /> One-time recovery code
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label htmlFor="recovery-code" className="sr-only">
              Recovery code
            </label>
            <Input
              id="recovery-code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABCDE-12345"
              className="h-11 w-48 font-mono tracking-widest"
            />
            <Button onClick={redeem} disabled={busy || code.trim().length < 8}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Use code
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            No codes left? Ask another administrator to reset your second factor. Every recovery
            attempt is recorded in the audit log.
          </p>
          <Button asChild variant="ghost" className="mt-3 px-0">
            <Link to="/settings/two-factor">Back to two-factor settings</Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default AccountRecovery;
