// Phase 2/4/5/7 | Role-aware Overview. The KPI set is chosen from the viewer's
// permissions, so one page serves every role and is never blank.
import { PAID_PLANS_VISIBLE } from "@/lib/paidPlans";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  ClipboardCheck,
  CreditCard,
  FileText,
  LifeBuoy,
  Layers,
  Star,
  Users,
  Wrench,
} from "lucide-react";
import KpiCard from "@/components/app/KpiCard";
import { Button } from "@/components/ui/button";
import { readAllRows } from "@/lib/accountExport";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { PageHeading, Panel, EmptyState, prettySlug } from "./dashUi";

// One counter helper. A failed count returns null, shown as "-", so a read
// error is never displayed as a real zero and never blanks the whole Overview.
const count = async (table: string, build?: (q: never) => unknown): Promise<number | null> => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let q: any = (supabase as any).from(table).select("*", { count: "exact", head: true });
    if (build) q = build(q as never);
    const { count: c, error } = await q;
    if (error) return null;
    return c ?? 0;
  } catch {
    return null;
  }
};

const Overview = () => {
  const { user } = useAuth();
  const { can, roles } = usePermissions();

  const isOperator = can("users.manage");
  const isEditor = can("content.edit");

  const { data: stats } = useQuery({
    queryKey: ["dash-overview", isOperator, isEditor, user?.id],
    queryFn: async () => {
      const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
      const [tools, favorites, recent, sessions] = await Promise.all([
        count("tools", (q) => (q as never as { is: (a: string, b: null) => unknown }).is("deleted_at", null)),
        count("favorites"),
        count("recent_activity"),
        count("canvas_sessions"),
      ]);

      let signups: number | null = 0;
      let subs: number | null = 0;
      let runs: number | null = 0;
      let inReview: number | null = 0;
      let contentEntries: number | null = 0;
      let tickets: number | null = 0;

      if (isOperator) {
        signups = await count("profiles", (q) =>
          (q as never as { gte: (a: string, b: string) => unknown }).gte("created_at", weekAgo));
        subs = await count("subscriptions", (q) =>
          (q as never as { eq: (a: string, b: string) => unknown }).eq("status", "active"));
        try {
          const usageFrom = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
          const usage = await readAllRows<{ run_count: number }>("tool_usage_stats", (lo, hi) =>
            supabase
              .from("tool_usage_stats")
              .select("run_count")
              .gte("day", usageFrom)
              .order("day", { ascending: true })
              .order("tool_slug", { ascending: true })
              .range(lo, hi),
          );
          runs = usage.reduce((a, r) => a + Number(r.run_count ?? 0), 0);
        } catch {
          runs = null;
        }
        // Open means not deleted and not resolved, closed or cancelled.
        tickets = await count("cs_tickets", (q) =>
          (q as never as { is: (a: string, b: null) => { or: (f: string) => unknown } })
            .is("deleted_at", null)
            .or("status_slug.is.null,status_slug.not.in.(resolved,closed,cancelled)"));
      }
      if (isOperator || isEditor) {
        inReview = await count("tool_content", (q) =>
          (q as never as { eq: (a: string, b: string) => unknown }).eq("status", "in_review"));
        contentEntries = await count("tool_content");
      }

      return { tools, favorites, recent, sessions, signups, subs, runs, inReview, contentEntries, tickets };
    },
  });

  const { data: audit } = useQuery({
    queryKey: ["dash-overview-audit"],
    queryFn: async () => {
      const { data } = await supabase
        .from("audit_logs")
        .select("id, action, entity_type, created_at")
        .order("created_at", { ascending: false })
        .limit(10);
      return data ?? [];
    },
    enabled: can("audit.view"),
  });

  const { data: favs } = useQuery({
    queryKey: ["dash-overview-favs", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("favorites")
        .select("tool_slug")
        .eq("user_id", user!.id)
        .limit(6);
      return data ?? [];
    },
    enabled: !!user?.id,
  });

  return (
    <>
      <PageHeading
        title="Overview"
        description={`Signed in as ${user?.email ?? "your account"}${roles.length ? ` | roles: ${roles.join(", ")}` : ""}`}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isOperator ? (
          <>
            <KpiCard label="Signups this week" value={stats?.signups ?? "-"} icon={Users} />
            <KpiCard label="Active subscriptions" value={stats?.subs ?? "-"} icon={CreditCard} />
            <KpiCard label="Tool runs (30 days)" value={stats?.runs ?? "-"} icon={BarChart3} />
            <KpiCard label="Open tickets" value={stats?.tickets ?? "-"} icon={LifeBuoy} />
          </>
        ) : isEditor ? (
          <>
            <KpiCard label="Awaiting review" value={stats?.inReview ?? "-"} icon={ClipboardCheck} />
            <KpiCard label="Tools in catalogue" value={stats?.tools ?? "-"} icon={Wrench} />
            <KpiCard label="Content entries" value={stats?.contentEntries ?? "-"} icon={FileText} />
            <KpiCard label="Saved sessions" value={stats?.sessions ?? "-"} icon={Layers} />
          </>
        ) : (
          <>
            <KpiCard label="Tools available" value={stats?.tools ?? "-"} icon={Wrench} />
            <KpiCard label="Your favourites" value={favs?.length ?? 0} icon={Star} />
            <KpiCard label="Saved sessions" value={stats?.sessions ?? "-"} icon={Layers} />
            {PAID_PLANS_VISIBLE && <KpiCard label="Plan" value={can("canvas.save") ? "Pro" : "Free"} icon={CreditCard} />}
          </>
        )}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel
          title="Your favourites"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link to="/dashboard/favorites">View all</Link>
            </Button>
          }
        >
          {favs && favs.length > 0 ? (
            <ul className="space-y-1 text-sm">
              {favs.map((f) => (
                <li key={f.tool_slug}>
                  <Link className="text-primary hover:underline" to={`/${f.tool_slug}`}>
                    {prettySlug(f.tool_slug)}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No favourites yet"
              hint="Tap the star on any tool card to keep it here."
            />
          )}
        </Panel>

        {can("audit.view") ? (
          <Panel
            title="Recent admin activity"
            actions={
              <Button asChild variant="ghost" size="sm">
                <Link to="/dashboard/admin/audit">Audit log</Link>
              </Button>
            }
          >
            {audit && audit.length > 0 ? (
              <ul className="space-y-1 text-sm text-muted-foreground">
                {audit.map((a) => (
                  <li key={a.id} className="truncate">
                    <span className="text-foreground">{a.action}</span> | {a.entity_type} |{" "}
                    {new Date(a.created_at).toLocaleString()}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No activity recorded yet" />
            )}
          </Panel>
        ) : (
          <Panel title="Work faster">
            <p className="text-sm text-muted-foreground">
              Every tool runs on your device | files never leave it. Open Canvas to keep several
              tools side by side.
            </p>
            <div className="mt-4 flex gap-2">
              <Button asChild size="sm">
                <Link to="/tools">Browse tools</Link>
              </Button>
              {PAID_PLANS_VISIBLE && !can("canvas.save") && (
                <Button asChild size="sm" variant="outline">
                  <Link to="/dashboard/plans">Upgrade to Pro</Link>
                </Button>
              )}
            </div>
          </Panel>
        )}
      </div>
    </>
  );
};

export default Overview;
