import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export default function DsrVerify() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = useState<"pending" | "ok" | "error">("pending");
  const [message, setMessage] = useState<string>("");

  useEffect(() => {
    if (!token) { setState("error"); setMessage("Missing verification token."); return; }
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke(
          `dsr-verify?token=${encodeURIComponent(token)}`,
          { method: "GET" },
        );
        if (error) throw error;
        if ((data as any)?.ok) {
          setState("ok");
          setMessage(
            (data as any).already
              ? "This request was already verified. We're on it."
              : "Thanks | your data request is verified. We'll process it within 30 days.",
          );
        } else {
          setState("error");
          setMessage((data as any)?.error ?? "Unable to verify this link.");
        }
      } catch (e) {
        setState("error");
        setMessage((e as Error).message);
      }
    })();
  }, [token]);

  return (
    <>
      <SEOHead
        title="Verify data request | DocTools"
        description="Verify your GDPR / CCPA data-subject request."
        noindex
      />
      <Header />
      <main className="container max-w-xl py-20">
        <div className="rounded-xl border bg-card p-8 text-center">
          {state === "pending" && (
            <>
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
              <h1 className="mt-4 font-display text-xl font-semibold">Verifying your request</h1>
            </>
          )}
          {state === "ok" && (
            <>
              <CheckCircle2 className="mx-auto h-10 w-10 text-primary" />
              <h1 className="mt-4 font-display text-xl font-semibold">Request verified</h1>
              <p className="mt-2 text-sm text-muted-foreground">{message}</p>
              <Button asChild className="mt-6"><Link to="/privacy/requests">View my requests</Link></Button>
            </>
          )}
          {state === "error" && (
            <>
              <XCircle className="mx-auto h-10 w-10 text-destructive" />
              <h1 className="mt-4 font-display text-xl font-semibold">Verification failed</h1>
              <p className="mt-2 text-sm text-muted-foreground">{message}</p>
              <Button asChild variant="outline" className="mt-6"><Link to="/privacy/requests">File a new request</Link></Button>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
