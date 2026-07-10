import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Mail } from "lucide-react";
import { trackFunnel } from "@/lib/funnel";
import { useToast } from "@/hooks/use-toast";

/**
 * ExitIntentEmailModal | fires once per session when the pointer leaves the
 * viewport top edge. Offers newsletter subscription as a soft ask (no signup
 * required). Dismissible; never re-shown in the same session.
 */
const SESSION_KEY = "doctools:exit-intent:shown";

export default function ExitIntentEmailModal() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (sessionStorage.getItem(SESSION_KEY)) return;

    let armed = false;
    const armTimer = window.setTimeout(() => {
      armed = true;
    }, 10_000); // require 10s on page before arming

    const onLeave = (e: MouseEvent) => {
      if (!armed) return;
      if (e.clientY <= 0 && e.relatedTarget === null) {
        sessionStorage.setItem(SESSION_KEY, "1");
        setOpen(true);
        document.removeEventListener("mouseout", onLeave);
      }
    };
    document.addEventListener("mouseout", onLeave);
    return () => {
      window.clearTimeout(armTimer);
      document.removeEventListener("mouseout", onLeave);
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) return;
    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc("subscribe_newsletter", {
        _email: email,
        _source: "exit_intent",
      });
      if (error) throw error;
      trackFunnel("email_captured", { source: "exit_intent" });
      toast({ title: "Thanks! Check your inbox to confirm." });
      setOpen(false);
    } catch (err) {
      toast({ title: "Could not subscribe", description: String(err), variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Mail className="h-5 w-5" />
          </div>
          <DialogTitle className="text-center">Before you go</DialogTitle>
          <DialogDescription className="text-center">
            One useful tool a week, no spam. Unsubscribe any time.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <Input
            type="email"
            required
            placeholder="you@work.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
          />
          <Button type="submit" disabled={submitting}>
            {submitting ? "Subscribing..." : "Get the weekly digest"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
