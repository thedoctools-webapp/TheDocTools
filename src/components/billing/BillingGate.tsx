// Wraps premium features and shows an upgrade prompt when the user lacks entitlement.
import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Lock, Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useEntitlements } from "@/hooks/useEntitlements";
import type { FeatureKey } from "@/lib/billing/entitlements";

interface Props {
  feature: FeatureKey;
  children: ReactNode;
  fallback?: ReactNode;
  title?: string;
  description?: string;
}

export default function BillingGate({
  feature,
  children,
  fallback,
  title = "Upgrade required",
  description = "This feature is available on a higher plan.",
}: Props) {
  const { can, isLoading } = useEntitlements();

  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (can(feature)) return <>{children}</>;
  if (fallback) return <>{fallback}</>;

  return (
    <Card className="border-dashed">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="h-4 w-4" /> {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          Unlock {feature} tools and more with a paid plan.
        </p>
        <Button asChild size="sm">
          <Link to="/pricing">
            <Sparkles className="mr-2 h-4 w-4" />
            View plans
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
