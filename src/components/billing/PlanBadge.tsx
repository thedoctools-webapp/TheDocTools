// Compact badge showing the current user's plan.
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import { useEntitlements } from "@/hooks/useEntitlements";

export default function PlanBadge({ asLink = true }: { asLink?: boolean }) {
  const { entitlements, isLoading } = useEntitlements();
  if (isLoading) return null;
  const variant = entitlements.planCode === "free" ? "secondary" : "default";
  const badge = <Badge variant={variant}>{entitlements.planName}</Badge>;
  return asLink ? <Link to="/billing">{badge}</Link> : badge;
}
