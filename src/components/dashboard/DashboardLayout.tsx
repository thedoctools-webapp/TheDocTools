import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import DashboardSidebar from "./DashboardSidebar";
import NotificationCenter from "./NotificationCenter";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import AutoBreadcrumbs from "@/components/navigation/AutoBreadcrumbs";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Link } from "react-router-dom";
import { ExternalLink, ShieldCheck } from "lucide-react";

const DashboardLayout = ({ children }: { children: React.ReactNode }) => {
  const { user, profile } = useAuth();
  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : user?.email?.[0]?.toUpperCase() || "?";

  const isProd = typeof window !== "undefined" && !/(localhost|preview|lovable\.app)/i.test(window.location.hostname);

  return (
    <SidebarProvider>
      <div className="min-h-dvh flex w-full bg-background">
        <DashboardSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b bg-background/80 backdrop-blur-md px-4">
            <div className="flex items-center gap-3">
              <SidebarTrigger className="shrink-0" />
              {/* Phase 6 - environment pill */}
              <span
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                  isProd ? "border-primary/30 text-primary" : "border-amber-500/40 text-amber-600 dark:text-amber-400"
                }`}
                aria-label={`Environment: ${isProd ? "Production" : "Preview"}`}
              >
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                {isProd ? "Production" : "Preview"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {/* Phase 6 - return to marketing site */}
              <Link
                to="/"
                className="hidden md:inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                Return to site
              </Link>
              <ThemeSwitcher />
              <NotificationCenter />
              <Link to="/profile" aria-label="Open profile">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={profile?.avatar_url || ""} />
                  <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                </Avatar>
              </Link>
            </div>
          </header>
          <main className="flex-1 overflow-auto p-6">
            <AutoBreadcrumbs className="mb-4" />
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default DashboardLayout;
