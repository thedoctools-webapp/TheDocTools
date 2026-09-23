// Phase 2 | Route layout: every /dashboard/* page renders inside the one shell.
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import AppShell from "@/components/app/AppShell";
import PageSkeleton from "@/components/PageSkeleton";
import { useAuth } from "@/contexts/AuthContext";

const DashLayout = () => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageSkeleton />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;

  return (
    <>
      <Helmet>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <AppShell>
        <Outlet />
      </AppShell>
    </>
  );
};

export default DashLayout;
