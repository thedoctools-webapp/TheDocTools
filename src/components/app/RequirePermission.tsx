// Phase 2 | Route guard that asks for a permission key, never a role name.
// Server-side RLS stays authoritative; this is the UX affordance.
import { Link, Navigate, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { useUserRole } from "@/hooks/useUserRole";
import PageSkeleton from "@/components/PageSkeleton";
import { Button } from "@/components/ui/button";

/** Permission keys that require a second factor on the current session. */
const STEP_UP = new Set([
  "admin.access",
  "users.manage",
  "roles.assign",
  "tools.manage",
  "content.edit",
  "content.review",
  "content.publish",
  "seo.manage",
  "billing.manage",
  "settings.manage",
  "flags.manage",
  "compliance.manage",
  "support.tickets",
  "growth.view",
  "audit.view",
  "analytics.view",
  "personas.manage",
  "media.manage",
]);

interface Props {
  slug: string;
  children: React.ReactNode;
}

const RequirePermission = ({ slug, children }: Props) => {
  const { user, loading } = useAuth();
  const { can, isLoading } = usePermissions();
  const { isAal2, isLoading: roleLoading } = useUserRole();
  const location = useLocation();

  if (loading || isLoading || roleLoading) return <PageSkeleton />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (!can(slug)) return <Navigate to="/dashboard" replace />;

  if (STEP_UP.has(slug) && !isAal2) {
    const next = encodeURIComponent(location.pathname + location.search);
    return (
      <div className="mx-auto max-w-xl rounded-xl border bg-card p-6">
        <ShieldAlert className="h-5 w-5 text-primary" aria-hidden="true" />
        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-foreground">
          Two-factor verification needed
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This area manages other people's accounts or public content, so it needs a second
          factor on this sign-in.
        </p>
        <Button asChild className="mt-5">
          <Link to={`/settings/two-factor?next=${next}`}>Set up two-factor</Link>
        </Button>
      </div>
    );
  }

  return <>{children}</>;
};

export default RequirePermission;
