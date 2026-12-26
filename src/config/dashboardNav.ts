// Phase 2 | Single navigation registry.
// Every destination declares the permission key it needs. The shared shell
// renders only what the signed-in user is allowed to reach, so a role change
// reshapes the sidebar without touching component code.
import { PAID_PLANS_VISIBLE } from "@/lib/paidPlans";
import {
  BarChart3,
  Building2,
  CalendarClock,
  ClipboardCheck,
  CreditCard,
  FileSearch,
  FileText,
  Flag,
  Gauge,
  Image,
  KeyRound,
  Layers,
  LifeBuoy,
  Link2,
  ListOrdered,
  Megaphone,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  title: string;
  url: string;
  icon: LucideIcon;
  /** Permission key required to see this entry. null = any signed-in user. */
  permission: string | null;
  end?: boolean;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export const dashboardNav: NavSection[] = [
  {
    label: "My workspace",
    items: [
      { title: "Overview", url: "/dashboard", icon: Gauge, permission: null, end: true },
      { title: "Favourites", url: "/dashboard/favorites", icon: Star, permission: null },
      { title: "Recently used", url: "/dashboard/recent", icon: ListOrdered, permission: null },
      { title: "Canvas sessions", url: "/dashboard/canvas", icon: Layers, permission: "canvas.save" },
      ...(PAID_PLANS_VISIBLE ? [{ title: "Plans", url: "/dashboard/plans", icon: CreditCard, permission: null }] : []),
      { title: "Account", url: "/dashboard/account", icon: Settings, permission: null },
      { title: "Team seats", url: "/dashboard/team", icon: Users, permission: "team.manage" },
    ],
  },
  {
    label: "Content",
    items: [
      { title: "Tool content", url: "/dashboard/content/tools", icon: FileText, permission: "content.edit" },
      { title: "Blog", url: "/dashboard/content/blog", icon: ScrollText, permission: "blog.view" },
      { title: "Personas", url: "/dashboard/content/personas", icon: Sparkles, permission: "personas.manage" },
      { title: "Media library", url: "/dashboard/content/media", icon: Image, permission: "media.manage" },
      { title: "Approval queue", url: "/dashboard/content/queue", icon: ClipboardCheck, permission: "content.review" },
    ],
  },
  {
    label: "SEO",
    items: [
      { title: "SEO overview", url: "/dashboard/seo", icon: Search, permission: "seo.manage", end: true },
      { title: "Meta & schema", url: "/dashboard/seo/meta", icon: FileSearch, permission: "seo.manage" },
      { title: "Sitemap", url: "/dashboard/seo/sitemap", icon: CalendarClock, permission: "seo.manage" },
      { title: "Redirects", url: "/dashboard/seo/redirects", icon: Link2, permission: "seo.manage" },
      { title: "Keywords", url: "/dashboard/seo/keywords", icon: Megaphone, permission: "seo.manage" },
      { title: "Technical audit", url: "/dashboard/seo/audits", icon: FileSearch, permission: "seo.manage" },
    ],
  },
  {
    label: "Operations",
    items: [
      { title: "Users & roles", url: "/dashboard/admin/users", icon: Users, permission: "users.manage" },
      { title: "Tool catalogue", url: "/dashboard/admin/tools", icon: Wrench, permission: "tools.manage" },
      { title: "Billing & plans", url: "/dashboard/admin/billing", icon: CreditCard, permission: "billing.manage" },
      { title: "Monetization readiness", url: "/dashboard/admin/monetization", icon: CreditCard, permission: "billing.manage" },
      { title: "Analytics", url: "/dashboard/admin/analytics", icon: BarChart3, permission: "analytics.view" },
      { title: "Analytics integrations", url: "/dashboard/admin/integrations", icon: BarChart3, permission: "analytics.view" },
      { title: "Audit log", url: "/dashboard/admin/audit", icon: ScrollText, permission: "audit.view" },
      { title: "Roadmap", url: "/dashboard/admin/roadmap", icon: CalendarClock, permission: "admin.access" },
      { title: "Feature flags", url: "/dashboard/admin/flags", icon: Flag, permission: "flags.manage" },
      { title: "Compliance", url: "/dashboard/admin/compliance", icon: ShieldCheck, permission: "compliance.manage" },
      { title: "Support queue", url: "/dashboard/support", icon: LifeBuoy, permission: "support.tickets" },
      { title: "Growth", url: "/dashboard/growth", icon: Megaphone, permission: "growth.view" },
      { title: "Developer portal", url: "/dashboard/developer", icon: KeyRound, permission: "developer.portal" },
      { title: "Settings", url: "/dashboard/admin/settings", icon: Building2, permission: "settings.manage" },
    ],
  },
];

export const allNavItems = dashboardNav.flatMap((s) => s.items);
