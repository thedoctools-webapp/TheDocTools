// P21 reusable newsletter signup form | double opt-in.
// On success, shows the confirmation link inline. In production this token
// would be delivered by email; the inline link keeps the flow testable until
// the auth-email domain is wired to a marketing sender.

import { useState } from "react";
import { Mail, Loader2, CheckCircle2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useNewsletterSubscribe } from "@/hooks/useNewsletter";

interface Props {
  source?: string;
  compact?: boolean;
}

export default function NewsletterSignup({ source = "footer", compact }: Props) {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [alreadyConfirmed, setAlreadyConfirmed] = useState(false);
  const subscribe = useNewsletterSubscribe();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) {
      toast.error("Please enter a valid email");
      return;
    }
    try {
      const res = await subscribe.mutateAsync({ email, source });
      if (!res.ok) {
        toast.error(res.error ?? "Subscription failed");
        return;
      }
      if (res.status === "confirmed") {
        setAlreadyConfirmed(true);
        toast.success("You are already subscribed");
        return;
      }
      setToken(res.confirm_token ?? null);
      toast.success("Check your inbox to confirm");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Subscription failed");
    }
  };

  if (alreadyConfirmed) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <CheckCircle2 className="h-4 w-4 text-primary" />
        You are already on the list.
      </p>
    );
  }

  if (token) {
    const confirmUrl = `${window.location.origin}/newsletter/confirm?token=${token}`;
    return (
      <div className="space-y-2 text-sm text-muted-foreground">
        <p className="flex items-center gap-2 text-foreground">
          <Mail className="h-4 w-4 text-primary" />
          Confirmation link ready
        </p>
        <p>Click to complete your subscription.</p>
        <a
          href={confirmUrl}
          className="inline-block break-all text-primary underline"
        >
          {confirmUrl}
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className={compact ? "flex gap-2" : "flex flex-col gap-2 sm:flex-row"}>
      <Input
        type="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        className="flex-1"
        aria-label="Email address"
      />
      <Button type="submit" disabled={subscribe.isPending}>
        {subscribe.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Subscribe"}
      </Button>
    </form>
  );
}
