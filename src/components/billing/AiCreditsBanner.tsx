// AI credits balance + low-balance upgrade CTA for tool pages.
import { PAID_PLANS_VISIBLE } from "@/lib/paidPlans";
import { Link } from "react-router-dom";
import { Sparkles, Zap } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useMyCredits } from "@/hooks/useAiCredits";
import { useEntitlements } from "@/hooks/useEntitlements";

interface Props {
  compact?: boolean;
}

export default function AiCreditsBanner({ compact = false }: Props) {
  const { data: credits, isLoading } = useMyCredits();
  const { entitlements } = useEntitlements();

  if (isLoading) return null;

  const balance = credits?.balance ?? 0;
  const granted = Math.max(credits?.lifetime_granted ?? entitlements.aiCredits, 1);
  const pct = Math.min(100, Math.max(0, (balance / granted) * 100));
  const empty = balance <= 0;
  const low = !empty && pct < 20;

  if (compact) {
    return (
      <Badge variant={empty ? "destructive" : low ? "secondary" : "outline"} className="gap-1">
        <Zap className="h-3 w-3" />
        {balance} AI credits
      </Badge>
    );
  }

  if (!empty && !low) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/30 px-3 py-2 text-sm">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-primary" />
          <span className="font-medium">{balance}</span>
          <span className="text-muted-foreground">AI credits remaining</span>
        </div>
        <Progress value={pct} className="h-1.5 w-32" />
      </div>
    );
  }

  return (
    <Alert variant={empty ? "destructive" : "default"}>
      <Sparkles className="h-4 w-4" />
      <AlertTitle>
        {empty ? "You're out of AI credits" : `Only ${balance} AI credits left`}
      </AlertTitle>
      <AlertDescription className="flex items-center justify-between gap-3">
        <span className="text-sm">
          {empty
            ? PAID_PLANS_VISIBLE ? "Upgrade or top up to keep using AI-powered tools." : "AI-powered tools are paused for this account."
            : PAID_PLANS_VISIBLE ? "Top up now to avoid interruptions." : "AI-powered tools pause when this reaches zero."}
        </span>
        {PAID_PLANS_VISIBLE && (
          <Button asChild size="sm">
            <Link to="/pricing">
              <Sparkles className="mr-2 h-4 w-4" />
              Upgrade
            </Link>
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

export function useHasAiCredits() {
  const { data } = useMyCredits();
  return (data?.balance ?? 0) > 0;
}
