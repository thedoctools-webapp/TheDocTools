import { NavLink, Outlet, useParams } from "react-router-dom";
import { Building2, Users, Layers, Network, Mail, ScrollText, Home, KeyRound, Webhook } from "lucide-react";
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
} from "@/components/ui/sidebar";
import { useAdminOrgs } from "@/hooks/admin/useAdminDirectory";

function DirectoryNav() {
  const { orgId } = useParams<{ orgId?: string }>();
  const base = orgId ? `/admin/directory/orgs/${orgId}` : "/admin/directory";
  const items = orgId
    ? [
        { title: "Overview", url: base, icon: Home, end: true },
        { title: "Members", url: `${base}/members`, icon: Users },
        { title: "Workspaces", url: `${base}/workspaces`, icon: Layers },
        { title: "Teams", url: `${base}/teams`, icon: Network },
        { title: "Departments", url: `${base}/departments`, icon: Network },
        { title: "Invitations", url: `${base}/invitations`, icon: Mail },
        { title: "SCIM", url: `${base}/scim`, icon: KeyRound },
        { title: "Webhooks", url: `${base}/webhooks`, icon: Webhook },
        { title: "Audit", url: `${base}/audit`, icon: ScrollText },
      ]
    : [{ title: "Organizations", url: "/admin/directory", icon: Building2, end: true }];

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Directory</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      end={item.end}
                      className={({ isActive }) =>
                        `flex items-center gap-2 ${isActive ? "bg-muted text-foreground" : "hover:bg-muted/50"}`
                      }
                    >
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

export default function AdminDirectoryLayout() {
  useAdminOrgs(); // prefetch
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <DirectoryNav />
        <div className="flex-1 flex flex-col">
          <header className="h-12 flex items-center border-b border-border px-2">
            <SidebarTrigger className="ml-2" />
            <h1 className="ml-3 text-sm font-medium">Admin | Directory</h1>
          </header>
          <main className="flex-1 p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
