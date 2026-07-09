import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowUpRight, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { staleReport, type StaleEntry } from "@/content/staleReport";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import EmptyState from "@/components/EmptyState";

interface Ticket {
  id: string;
  tool_id: string;
  level: "warn" | "fail";
  status: string;
  iso_week: string;
  created_at: string;
}

const REGISTRY_SOURCE_URL =
  "https://github.com/lovable-dev/doctools/blob/main/src/seo/registry/tools.ts";

export default function ContentHealth() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("content_tickets" as never)
        .select("id, tool_id, level, status, iso_week, created_at")
        .eq("status", "open")
        .order("created_at", { ascending: false });
      if (!cancelled) {
        setTickets((data as Ticket[] | null) ?? []);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(() => {
    const warn = staleReport.entries.filter((e) => e.level === "warn").length;
    const fail = staleReport.entries.filter((e) => e.level === "fail").length;
    return { warn, fail, tickets: tickets.length };
  }, [tickets]);

  const openTicketBy = useMemo(() => {
    const map = new Map<string, Ticket>();
    for (const t of tickets) if (!map.has(t.tool_id)) map.set(t.tool_id, t);
    return map;
  }, [tickets]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">Content health</h1>
        <p className="text-sm text-muted-foreground">
          Cadence report generated {new Date(staleReport.generatedAt).toLocaleString()}. Warn at{" "}
          {staleReport.warnDays}d, fail at {staleReport.failDays}d.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Warning" value={counts.warn} tone="warn" />
        <StatCard label="Failing" value={counts.fail} tone="fail" />
        <StatCard label="Open tickets" value={counts.tickets} tone="info" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tools flagged by the cadence check</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading tickets...</p>
          ) : staleReport.entries.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="All tools within cadence"
              description="No tool is past the 180-day warn threshold. The next quarterly review will refresh this list."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tool</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead className="text-right">Age (days)</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead>Open ticket</TableHead>
                  <TableHead className="text-right">Links</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staleReport.entries.map((e) => (
                  <StaleRow key={e.id} entry={e} ticket={openTicketBy.get(e.id)} />
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value, tone }: { label: string; value: number; tone: "warn" | "fail" | "info" }) {
  const toneClass =
    tone === "fail"
      ? "text-destructive"
      : tone === "warn"
      ? "text-amber-500"
      : "text-primary";
  return (
    <Card>
      <CardContent className="p-6">
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className={`mt-1 text-3xl font-semibold ${toneClass}`}>{value}</div>
      </CardContent>
    </Card>
  );
}

function StaleRow({ entry, ticket }: { entry: StaleEntry; ticket?: Ticket }) {
  return (
    <TableRow>
      <TableCell className="font-medium">{entry.id}</TableCell>
      <TableCell>
        <Badge variant={entry.level === "fail" ? "destructive" : "secondary"} className="capitalize">
          {entry.level === "fail" ? (
            <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
          ) : null}
          {entry.level}
        </Badge>
      </TableCell>
      <TableCell className="text-right tabular-nums">{entry.ageDays}</TableCell>
      <TableCell className="text-muted-foreground">{entry.updatedAt}</TableCell>
      <TableCell className="text-muted-foreground">
        {ticket ? `${ticket.iso_week} | ${ticket.status}` : "-"}
      </TableCell>
      <TableCell className="text-right">
        <div className="inline-flex gap-3">
          <Link
            to={entry.url}
            className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
          >
            Tool <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </Link>
          <a
            href={REGISTRY_SOURCE_URL}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"
          >
            Registry <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
      </TableCell>
    </TableRow>
  );
}
