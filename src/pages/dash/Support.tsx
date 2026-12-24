// Real support queue: open tickets with age, breach state and assignment,
// straight from the ticket table. Read plus claim/resolve, nothing heavier.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { PageHeading, Panel, EmptyState, prettySlug } from "./dashUi";
import { readAllRows } from "@/lib/accountExport";
import KpiCard from "@/components/app/KpiCard";
import { LifeBuoy, AlarmClock, UserCheck, CheckCircle2 } from "lucide-react";
import SupportTriage from "@/components/dash/SupportTriage";
import TicketDetail, { type TicketSummary } from "@/components/dash/TicketDetail";
import { Input } from "@/components/ui/input";

type Ticket = {
  id: string;
  reference: number | string | null;
  subject: string | null;
  status_slug: string | null;
  priority_slug: string | null;
  assignee_id: string | null;
  requester_email: string | null;
  tool_slug: string | null;
  first_response_breached: boolean | null;
  resolution_breached: boolean | null;
  resolution_due_at: string | null;
  created_at: string;
};

const CLOSED = ["resolved", "closed", "cancelled"];

const hoursSince = (iso: string) =>
  Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 3600000));

const Support = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"open" | "mine" | "breached" | "closed">("open");
  const [search, setSearch] = useState("");
  const [openTicket, setOpenTicket] = useState<TicketSummary | null>(null);

  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["dash-support-tickets"],
    queryFn: async () => {
      // Every ticket is read so the counters above the queue are exact.
      return readAllRows<Ticket>("cs_tickets", (lo, hi) =>
        supabase
          .from("cs_tickets")
          .select(
            "id, reference, subject, status_slug, priority_slug, assignee_id, requester_email, tool_slug, first_response_breached, resolution_breached, resolution_due_at, created_at",
          )
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(lo, hi),
      );
    },
  });

  const open = useMemo(
    () => data.filter((t) => !CLOSED.includes(t.status_slug ?? "open")),
    [data],
  );
  const mine = useMemo(() => open.filter((t) => t.assignee_id === user?.id), [open, user?.id]);
  const breached = useMemo(
    () => open.filter((t) => t.first_response_breached || t.resolution_breached),
    [open],
  );
  const unassigned = useMemo(() => open.filter((t) => !t.assignee_id), [open]);

  const closed = useMemo(() => data.filter((t) => CLOSED.includes(t.status_slug ?? "open")), [data]);
  const base = filter === "mine" ? mine : filter === "breached" ? breached : filter === "closed" ? closed : open;
  const q = search.trim().toLowerCase();
  const shown = q
    ? base.filter((t) => [t.subject, t.requester_email, t.tool_slug, String(t.reference ?? "")].some((v) => v?.toLowerCase().includes(q)))
    : base;

  const update = useMutation({
    mutationFn: async ({ id, patch }: {
      id: string;
      patch: { assignee_id?: string | null; status_slug?: string; resolved_at?: string | null };
    }) => {
      const { error } = await supabase.from("cs_tickets").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dash-support-tickets"] });
      toast({ title: "Ticket updated" });
    },
    onError: (e: Error) =>
      toast({ title: "Could not update the ticket", description: e.message, variant: "destructive" }),
  });

  return (
    <>
      <PageHeading
        title="Support queue"
        description="Open tickets, response targets and who is on them."
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Open tickets" value={isError ? "-" : open.length} icon={LifeBuoy} />
        <KpiCard label="Unassigned" value={isError ? "-" : unassigned.length} icon={UserCheck} />
        <KpiCard label="Past target" value={isError ? "-" : breached.length} icon={AlarmClock} />
        <KpiCard label="Assigned to me" value={isError ? "-" : mine.length} icon={CheckCircle2} />
      </div>

      <div className="mb-6">
        <Panel title="AI triage assistant">
          <SupportTriage />
        </Panel>
      </div>

      <Panel
        title="Queue"
        actions={
          <div className="flex flex-wrap gap-1">
            {(["open", "mine", "breached", "closed"] as const).map((f) => (
              <Button
                key={f}
                size="sm"
                variant={filter === f ? "default" : "ghost"}
                onClick={() => setFilter(f)}
              >
                {f === "open" ? "All open" : f === "mine" ? "Mine" : f === "breached" ? "Past target" : "Closed"}
              </Button>
            ))}
          </div>
        }
      >
        <label htmlFor="ticket-search" className="sr-only">Search tickets</label>
        <Input id="ticket-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search subject, email, tool or number" className="mb-3 min-h-[44px]" />
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading tickets…</p>
        ) : isError ? (
          <EmptyState title="Tickets could not be loaded" hint="No counts are shown because the read was incomplete." />
        ) : shown.length === 0 ? (
          <EmptyState
            title="Nothing waiting here"
            hint="New tickets appear as soon as someone writes in."
          />
        ) : (
          <ul className="divide-y">
            {shown.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium text-foreground">
                      {t.subject || t.reference || "Untitled ticket"}
                    </span>
                    {t.priority_slug && (
                      <Badge variant="outline">{prettySlug(t.priority_slug)}</Badge>
                    )}
                    {(t.first_response_breached || t.resolution_breached) && (
                      <Badge variant="destructive">Past target</Badge>
                    )}
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {t.requester_email || "No email on file"} · {hoursSince(t.created_at)}h old
                    {t.tool_slug ? ` · ${prettySlug(t.tool_slug)}` : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => setOpenTicket(t)}>Open</Button>
                  {!t.assignee_id && user?.id && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => update.mutate({ id: t.id, patch: { assignee_id: user.id } })}
                    >
                      Claim
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      update.mutate({
                        id: t.id,
                        patch: { status_slug: "resolved", resolved_at: new Date().toISOString() },
                      })
                    }
                  >
                    Resolve
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <TicketDetail
        ticket={openTicket ? data.find((t) => t.id === openTicket.id) ?? openTicket : null}
        onClose={() => setOpenTicket(null)}
      />
    </>
  );
};

export default Support;
