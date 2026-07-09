// P21 newsletter confirm | reads ?token= and calls confirm_newsletter RPC.
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useNewsletterConfirm } from "@/hooks/useNewsletter";

export default function NewsletterConfirm() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [result, setResult] = useState<"idle" | "ok" | "fail">("idle");
  const [message, setMessage] = useState("");
  const confirm = useNewsletterConfirm();

  useEffect(() => {
    if (!token) {
      setResult("fail");
      setMessage("Missing confirmation token.");
      return;
    }
    confirm
      .mutateAsync(token)
      .then((res) => {
        if (res.ok) {
          setResult("ok");
          setMessage("You are subscribed. See you in the next issue.");
        } else {
          setResult("fail");
          setMessage(res.error === "invalid_token" ? "This link is no longer valid." : "Confirmation failed.");
        }
      })
      .catch(() => {
        setResult("fail");
        setMessage("Confirmation failed. Please try again.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Helmet>
        <title>Newsletter confirmation | DocTools</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <Header />
      <main className="flex flex-1 items-center justify-center px-4">
        <div className="max-w-md rounded-2xl border bg-card p-8 text-center">
          {result === "idle" && (
            <>
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
              <p className="mt-4 text-sm text-muted-foreground">Confirming your subscription...</p>
            </>
          )}
          {result === "ok" && (
            <>
              <CheckCircle2 className="mx-auto h-10 w-10 text-primary" />
              <h1 className="mt-4 font-display text-2xl font-semibold">You are in.</h1>
              <p className="mt-2 text-sm text-muted-foreground">{message}</p>
              <Button asChild className="mt-6">
                <Link to="/">Back to DocTools</Link>
              </Button>
            </>
          )}
          {result === "fail" && (
            <>
              <XCircle className="mx-auto h-10 w-10 text-destructive" />
              <h1 className="mt-4 font-display text-2xl font-semibold">Confirmation failed</h1>
              <p className="mt-2 text-sm text-muted-foreground">{message}</p>
              <Button asChild variant="outline" className="mt-6">
                <Link to="/">Back to DocTools</Link>
              </Button>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
