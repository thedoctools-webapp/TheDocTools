// Phase 2 | ONE shared dashboard shell for every role.
// Top bar (logo, Cmd/Ctrl+K search, notifications, theme, account menu),
// permission-driven sidebar from the navigation registry, breadcrumb, content.
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LogOut, Search, User } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { NavLink } from "@/components/NavLink";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import NotificationsBell from "@/components/NotificationsBell";
import AutoBreadcrumbs from "@/components/navigation/AutoBreadcrumbs";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { dashboardNav } from "@/config/dashboardNav";

const ShellSidebar = () => {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { can } = usePermissions();

  const sections = dashboardNav
    .map((section) => ({
      ...section,
      items: section.items.filter((i) => i.permission === null || can(i.permission)),
    }))
    .filter((section) => section.items.length > 0);

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        <div className="px-4 py-4">
          <Link to="/" className="font-display text-lg font-bold text-foreground">
            Doc<span className="text-muted-foreground">Tools</span>
          </Link>
        </div>
        {sections.map((section) => (
          <SidebarGroup key={section.label}>
            <SidebarGroupLabel>{section.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to={item.url}
                        end={item.end}
                        className="hover:bg-sidebar-accent/50"
                        activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
                      >
                        <item.icon className="mr-2 h-4 w-4" aria-hidden="true" />
                        {!collapsed && <span>{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
};

const openCommandPalette = () => {
  window.dispatchEvent(
    new KeyboardEvent("keydown", { key: "k", metaKey: true, ctrlKey: true, bubbles: true }),
  );
  document.dispatchEvent(
    new KeyboardEvent("keydown", { key: "k", metaKey: true, ctrlKey: true, bubbles: true }),
  );
};

interface AppShellProps {
  children: React.ReactNode;
  actions?: React.ReactNode;
}

const AppShell = ({ children, actions }: AppShellProps) => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSignOut = async () => {
    if (signOut) await signOut();
    navigate("/", { replace: true });
  };

  return (
    <SidebarProvider>
      <div className="flex min-h-dvh w-full bg-background">
        <ShellSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b bg-background/80 px-4 backdrop-blur-md">
            <div className="flex min-w-0 items-center gap-3">
              <SidebarTrigger className="shrink-0" />
              <AutoBreadcrumbs className="min-w-0" />
            </div>
            <div className="flex items-center gap-1.5">
              {actions}
              <Button
                variant="ghost"
                size="icon"
                onClick={openCommandPalette}
                aria-label="Search (Command or Control + K)"
                className="min-h-11 min-w-11"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </Button>
              <NotificationsBell />
              <ThemeSwitcher />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="Account menu" className="min-h-11 min-w-11">
                    <User className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">
                    {user?.email ?? "Signed in"}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/dashboard/account">Account settings</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to={`/settings/two-factor?next=${encodeURIComponent(location.pathname)}`}>
                      Two-factor
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={handleSignOut}>
                    <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
          <main id="main" className="flex-1 overflow-auto p-4 sm:p-6">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default AppShell;
