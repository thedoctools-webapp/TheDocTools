// Wave 6 | Unified Admin Console hub
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import {
  Users, Building2, Wrench, ShieldAlert, Flag, Webhook, MessageSquare,
  FileText, GitBranch, Sparkles, Activity, BarChart3, AlertTriangle,
  Bug, ScrollText, Key, Boxes,
} from "lucide-react";

interface Stats {
  users: number | null;
  orgs: number | null;
  tools: number | null;
  pendingReports: number | null;
  dlqFailed: number | null;
  featureFlags: number | null;
}

const SECTIONS: {
  title: string;
  items: { to: string; label: string; desc: string; icon: any }[];
}[] = [
  {
    title: "Content",
    items: [
      { to: "/admin/moderation", label: "Moderation", desc: "Reports & flagged content", icon: ShieldAlert },
      { to: "/dashboard/admin/cms", label: "CMS", desc: "Pages & blocks", icon: FileText },
      { to: "/admin/blog-calendar", label: "Editorial calendar", desc: "Blog schedule", icon: ScrollText },
      { to: "/admin/changelog", label: "Changelog", desc: "Product releases", icon: GitBranch },
      { to: "/admin/content-health", label: "Content health", desc: "Stale & duplicate scan", icon: Activity },
    ],
  },
  {
    title: "Platform",
    items: [
      { to: "/admin", label: "Admin panel", desc: "Legacy control panel", icon: Boxes },
      { to: "/admin/performance", label: "Performance", desc: "SLOs & latency", icon: BarChart3 },
      { to: "/admin/dlq", label: "DLQ", desc: "Failed outbox / webhook jobs", icon: AlertTriangle },
      { to: "/admin/webhooks", label: "Webhooks", desc: "Endpoints & deliveries", icon: Webhook },
      { to: "/admin/openapi", label: "OpenAPI", desc: "Public API spec", icon: Key },
      { to: "/admin/debug", label: "Debug", desc: "Diagnostics tools", icon: Bug },
    ],
  },
  {
    title: "AI & Growth",
    items: [
      { to: "/admin/ai/models", label: "AI models", desc: "Routing & pricing", icon: Sparkles },
      { to: "/admin/ai/prompts", label: "AI prompts", desc: "Versions & evaluations", icon: MessageSquare },
      { to: "/admin/growth", label: "Growth", desc: "Referrals & funnels", icon: Users },
      { to: "/admin/enterprise", label: "Enterprise", desc: "Quotes & SSO leads", icon: Building2 },
      { to: "/admin/quotes", label: "Quotes", desc: "Enterprise pipeline", icon: FileText },
      { to: "/admin/sso", label: "SSO", desc: "SAML configuration", icon: ShieldAlert },
    ],
  },
];

function StatCard({ label, value, icon: Icon }: { label: string; value: number | null; icon: any }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <div className="rounded-md bg-primary/10 p-2 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <div className="text-2xl font-semibold tabular-nums">
            {value === null ? "|" : value.toLocaleString()}
          </div>
          <div className="text-xs text-muted-foreground">{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdminConsole() {
  const [stats, setStats] = useState<Stats>({
    users: null, orgs: null, tools: null, pendingReports: null, dlqFailed: null, featureFlags: null,
  });

  useEffect(() => {
    let mounted = true;
    (async () => {
      const count = async (table: string, filter?: (q: any) => any) => {
        let q = supabase.from(table as any).select("*", { count: "exact", head: true });
        if (filter) q = filter(q);
        const { count: c } = await q;
        return c ?? 0;
      };
      const [users, orgs, tools, pendingReports, dlqFailed, featureFlags] = await Promise.all([
        count("profiles"),
        count("orgs"),
        count("tools"),
        count("forum_reports", (q) => q.eq("status", "open")).catch(() => 0),
        count("outbox_events", (q) => q.eq("status", "failed")).catch(() => 0),
        count("feature_flags"),
      ]);
      if (mounted) setStats({ users, orgs, tools, pendingReports, dlqFailed, featureFlags });
    })();
    return () => { mounted = false; };
  }, []);

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-6">
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground">
          <Link to="/dashboard" className="hover:underline">Dashboard</Link> | Admin console
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Admin console</h1>
        <p className="text-sm text-muted-foreground">
          Unified operations surface across content, platform, and growth.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Users" value={stats.users} icon={Users} />
        <StatCard label="Orgs" value={stats.orgs} icon={Building2} />
        <StatCard label="Tools" value={stats.tools} icon={Wrench} />
        <StatCard label="Open reports" value={stats.pendingReports} icon={ShieldAlert} />
        <StatCard label="DLQ failed" value={stats.dlqFailed} icon={AlertTriangle} />
        <StatCard label="Feature flags" value={stats.featureFlags} icon={Flag} />
      </section>

      {SECTIONS.map((section) => (
        <section key={section.title} className="space-y-3">
          <h2 className="text-lg font-semibold">{section.title}</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.to} to={item.to} className="group">
                  <Card className="h-full transition-colors group-hover:border-primary/60">
                    <CardHeader className="flex flex-row items-center gap-3 space-y-0 pb-2">
                      <div className="rounded-md bg-muted p-2 text-foreground/80 group-hover:text-primary">
                        <Icon className="h-4 w-4" />
                      </div>
                      <CardTitle className="text-sm">{item.label}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
