import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import DashboardSidebar from "./DashboardSidebar";
import NotificationCenter from "./NotificationCenter";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import AutoBreadcrumbs from "@/components/navigation/AutoBreadcrumbs";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Link } from "react-router-dom";

const DashboardLayout = ({ children }: { children: React.ReactNode }) => {
  const { user, profile } = useAuth();
  const initials = profile?.full_name
    ? profile.full_name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : user?.email?.[0]?.toUpperCase() || "?";

  return (
    <SidebarProvider>
      <div className="min-h-dvh flex w-full bg-background">
        <DashboardSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b bg-background/80 backdrop-blur-md px-4">
            <SidebarTrigger className="shrink-0" />
            <div className="flex items-center gap-2">
              <ThemeSwitcher />
              <NotificationCenter />
              <Link to="/profile">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={profile?.avatar_url || ""} />
                  <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                </Avatar>
              </Link>
            </div>
          </header>
          <main className="flex-1 overflow-auto p-6">
            {/* Wave E: dashboard breadcrumbs derived from route. */}
            <AutoBreadcrumbs className="mb-4" />
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default DashboardLayout;
