import { Link } from "react-router-dom";
import { Sparkles, X } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { trackFunnel } from "@/lib/funnel";
import { cn } from "@/lib/utils";

/**
 * SignupNudge | small, dismissible primitive that appears in success/peak-end
 * moments for anonymous users. Ties account creation to a concrete benefit
 * (history persistence) rather than a generic "sign up" ask.
 */
interface Props {
  tool?: string;
  reason?: string;
  className?: string;
}

export default function SignupNudge({
  tool,
  reason = "Save this to your history so you can come back to it later.",
  className,
}: Props) {
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState(false);

  if (user || dismissed) return null;

  return (
    <div
      className={cn(
        "relative flex flex-col gap-2 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss"
        className="absolute right-2 top-2 rounded p-1 text-muted-foreground hover:bg-muted/50"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <div className="flex items-start gap-3 pr-6">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
        <div className="text-sm">
          <div className="font-medium text-foreground">Keep this in your history</div>
          <div className="text-muted-foreground">{reason}</div>
        </div>
      </div>
      <Link
        to="/login"
        onClick={() => trackFunnel("signup_started", { tool, source: "success_state" })}
        className="inline-flex shrink-0 items-center justify-center rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
      >
        Create free account
      </Link>
    </div>
  );
}
