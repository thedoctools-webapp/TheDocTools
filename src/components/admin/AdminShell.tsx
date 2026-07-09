// Wave L - AdminShell. Consistent chrome for every /admin route: sidebar,
// sticky header with breadcrumb, and a scroll-managed main. Admin pages
// wrap their contents with <AdminShell>...</AdminShell> instead of
// duplicating layout markup.
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import AdminSidebar from "./AdminSidebar";
import AutoBreadcrumbs from "@/components/navigation/AutoBreadcrumbs";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";

interface AdminShellProps {
  children: React.ReactNode;
  /** Optional right-hand cluster (e.g. "New user" button). */
  actions?: React.ReactNode;
}

const AdminShell = ({ children, actions }: AdminShellProps) => (
  <SidebarProvider>
    <div className="flex min-h-dvh w-full bg-background">
      <AdminSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b bg-background/80 px-4 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <SidebarTrigger className="shrink-0" />
            <AutoBreadcrumbs className="min-w-0" />
          </div>
          <div className="flex items-center gap-2">
            {actions}
            <ThemeSwitcher />
          </div>
        </header>
        <main id="main" className="flex-1 overflow-auto p-6">
          {children}
        </main>
      </div>
    </div>
  </SidebarProvider>
);

export default AdminShell;
