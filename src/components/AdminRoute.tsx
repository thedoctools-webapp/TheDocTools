import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { Link, Navigate, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import PageSkeleton from "./PageSkeleton";
import Header from "./Header";
import Footer from "./Footer";
import { Button } from "./ui/button";

const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  const { isAdmin, isAdminRole, isLoading } = useUserRole();
  const location = useLocation();

  if (loading || isLoading) return <PageSkeleton />;

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // An admin whose session has not passed a second factor used to be bounced
  // silently to the home page, which looked like a broken link. Explain it and
  // offer the way forward instead.
  if (!isAdmin && isAdminRole) {
    const next = encodeURIComponent(location.pathname + location.search);
    return (
      <div className="flex min-h-dvh flex-col bg-background">
        <Header />
        <main id="main" className="container max-w-xl flex-1 py-16">
          <div className="steel-bay rounded-2xl p-6">
            <ShieldAlert className="h-5 w-5 text-primary" aria-hidden="true" />
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-foreground">
              Two-factor verification needed
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Your account has admin access, but admin pages also require a second factor on
              this sign-in. Set it up or enter a code to continue.
            </p>
            <Button asChild className="mt-5">
              <Link to={`/settings/two-factor?next=${next}`}>Set up two-factor</Link>
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

export default AdminRoute;
