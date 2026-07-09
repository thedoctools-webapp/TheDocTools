// Wave L - Admin sidebar. Mirrors DashboardSidebar's shape so both surfaces
// feel consistent, but scopes navigation to admin-only destinations. Pages
// under /admin/* should compose AdminShell (below) which mounts this in a
// SidebarProvider next to a top header with breadcrumbs.
import {
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  FileText,
  Gauge,
  KeyRound,
  Layers,
  ScrollText,
  Server,
  ShieldCheck,
  Sparkles,
  Users,
  Webhook,
} from "lucide-react";
import { useLocation } from "react-router-dom";
import { NavLink } from "@/components/NavLink";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

const overview = [
  { title: "Overview", url: "/admin", icon: Gauge },
  { title: "Analytics", url: "/admin/analytics", icon: BarChart3 },
  { title: "Observability", url: "/admin/debug", icon: Server },
];

const operations = [
  { title: "Users", url: "/dashboard/users", icon: Users },
  { title: "Enterprise", url: "/admin/enterprise", icon: Building2 },
  { title: "Webhooks", url: "/admin/webhooks", icon: Webhook },
  { title: "SSO", url: "/admin/sso", icon: ShieldCheck },
  { title: "Quotes", url: "/admin/quotes", icon: FileText },
];

const content = [
  { title: "CMS", url: "/admin/cms", icon: Layers },
  { title: "Changelog", url: "/admin/changelog", icon: ScrollText },
  { title: "Blog Calendar", url: "/admin/blog", icon: Calendar },
  { title: "Docs / OpenAPI", url: "/admin/openapi", icon: BookOpen },
];

const ai = [
  { title: "AI Models", url: "/admin/ai/models", icon: Sparkles },
  { title: "AI Prompts", url: "/admin/ai/prompts", icon: KeyRound },
  { title: "Moderation", url: "/admin/moderation", icon: ShieldCheck },
];

const AdminSidebar = () => {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { pathname } = useLocation();

  const renderItems = (items: typeof overview) =>
    items.map((item) => (
      <SidebarMenuItem key={item.title}>
        <SidebarMenuButton asChild>
          <NavLink
            to={item.url}
            end={item.url === "/admin"}
            className="hover:bg-sidebar-accent/50"
            activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
          >
            <item.icon className="mr-2 h-4 w-4" />
            {!collapsed && <span>{item.title}</span>}
          </NavLink>
        </SidebarMenuButton>
      </SidebarMenuItem>
    ));

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        <div className="px-4 py-4">
          <span className="font-display text-lg font-bold text-foreground">
            Doc<span className="text-primary">Tools</span>
          </span>
          {!collapsed && (
            <span className="ml-2 rounded-md border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
              Admin
            </span>
          )}
        </div>

        <SidebarGroup>
          <SidebarGroupLabel>Overview</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(overview)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Operations</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(operations)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Content</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(content)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>AI</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{renderItems(ai)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
};

export default AdminSidebar;
