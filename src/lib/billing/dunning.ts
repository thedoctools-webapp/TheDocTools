// Dunning state machine | maps subscription status to a user-facing state and
// the next recommended action. Provider-neutral placeholder | when a real
// payment provider is wired, the retry action will hand off to the provider.
export type DunningState =
  | "healthy"
  | "trialing"
  | "grace" // past_due within grace window
  | "delinquent" // past_due beyond grace, close to cancel
  | "canceled"
  | "incomplete";

export interface DunningInfo {
  state: DunningState;
  banner: string | null;
  cta: { label: string; variant: "default" | "destructive" | "secondary" } | null;
  daysUntilCancel: number | null;
}

// Grace window before we auto-cancel a past_due subscription.
export const DUNNING_GRACE_DAYS = 7;

export function resolveDunning(sub: {
  status?: string | null;
  current_period_end?: string | null;
  cancel_at?: string | null;
} | null | undefined): DunningInfo {
  if (!sub) return { state: "healthy", banner: null, cta: null, daysUntilCancel: null };

  if (sub.status === "trialing") {
    return { state: "trialing", banner: "You're on a trial. Add a payment method before it ends.", cta: { label: "Update payment", variant: "default" }, daysUntilCancel: null };
  }
  if (sub.status === "incomplete") {
    return { state: "incomplete", banner: "Payment not completed. Finish checkout to activate your plan.", cta: { label: "Complete checkout", variant: "default" }, daysUntilCancel: null };
  }
  if (sub.status === "canceled") {
    return { state: "canceled", banner: "Subscription canceled.", cta: null, daysUntilCancel: 0 };
  }
  if (sub.status === "past_due") {
    const periodEnd = sub.current_period_end ? new Date(sub.current_period_end).getTime() : Date.now();
    const graceEnd = periodEnd + DUNNING_GRACE_DAYS * 86_400_000;
    const days = Math.max(0, Math.ceil((graceEnd - Date.now()) / 86_400_000));
    if (days > 2) {
      return { state: "grace", banner: `Payment failed. We'll retry automatically. ${days} days until cancellation.`, cta: { label: "Retry payment", variant: "default" }, daysUntilCancel: days };
    }
    return { state: "delinquent", banner: `Final notice: payment overdue. Access ends in ${days} day(s).`, cta: { label: "Retry payment", variant: "destructive" }, daysUntilCancel: days };
  }
  return { state: "healthy", banner: null, cta: null, daysUntilCancel: null };
}
