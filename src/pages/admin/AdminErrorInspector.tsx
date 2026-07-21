// Admin dashboard: filter/inspect entries in `error_reports` by trace ID,
// tool slug, and time range. Complements AdminErrorGroups (which shows
// aggregated groups) by giving an admin a raw-record inspector with the
// same trace / route / metadata fields the client-side monitoring emits.
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, Search, RefreshCw, X } from "lucide-react";
import { Helmet } from "react-helmet-async";

interface ErrorRow {
  id: string;
  fingerprint: string;
  service: string;
  message: string;
  stack: string | null;
  first_seen_at: string;
  last_seen_at: string;
  count: number;
  resolved: boolean;
  metadata: Record<string, unknown> | null;
}

function toIso(local: string): string | null {
  if (!local) return null;
  const d = new Date(local);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

function defaultSince(): string {
  const d = new Date(Date.now() - 24 * 60 * 60 * 1000);
  d.setSeconds(0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
function defaultUntil(): string {
  const d = new Date();
  d.setSeconds(0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function AdminErrorInspector() {
  const [traceId, setTraceId] = useState("");
  const [slug, setSlug] = useState("");
  const [since, setSince] = useState<string>(defaultSince());
  const [until, setUntil] = useState<string>(defaultUntil());
  const [onlyOpen, setOnlyOpen] = useState(true);

  const filters = useMemo(
    () => ({
      traceId: traceId.trim(),
      slug: slug.trim().replace(/^\//, "").toLowerCase(),
      sinceIso: toIso(since),
      untilIso: toIso(until),
      onlyOpen,
    }),
    [traceId, slug, since, until, onlyOpen]
  );

  const { data, isLoading, isFetching, refetch, error } = useQuery({
    queryKey: ["admin.error-inspector", filters],
    queryFn: async (): Promise<ErrorRow[]> => {
      let q = supabase
        .from("error_reports")
        .select(
          "id,fingerprint,service,message,stack,first_seen_at,last_seen_at,count,resolved,metadata"
        )
        .order("last_seen_at", { ascending: false })
        .limit(200);

      if (filters.sinceIso) q = q.gte("last_seen_at", filters.sinceIso);
      if (filters.untilIso) q = q.lte("last_seen_at", filters.untilIso);
      if (filters.onlyOpen) q = q.eq("resolved", false);
      // JSONB filters via PostgREST containment.
      if (filters.traceId) q = q.contains("metadata", { traceId: filters.traceId });

      const { data, error } = await q;
      if (error) throw error;
      const rows = (data ?? []) as ErrorRow[];

      // Client-side slug filter: match pathname or url in metadata against
      // the /<slug> route. Cheap; result set is already capped at 200.
      if (filters.slug) {
        const s = filters.slug;
        return rows.filter((r) => {
          const m = (r.metadata ?? {}) as Record<string, unknown>;
          const paths = [m.pathname, m.url, m.route]
            .filter((v): v is string => typeof v === "string")
            .map((v) => v.toLowerCase());
          if (paths.some((p) => p.includes(`/${s}`))) return true;
          return r.message.toLowerCase().includes(s);
        });
      }
      return rows;
    },
    refetchInterval: 60_000,
    staleTime: 15_000,
  });

  const rows = data ?? [];

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <Helmet>
        <title>Error inspector | Admin</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>

      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight">Error inspector</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Query the <code>error_reports</code> table by trace ID, tool slug, and time window.
          Trace IDs are attached automatically by the client monitoring layer.
        </p>
      </header>

      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label htmlFor="trace">Trace ID</Label>
              <Input
                id="trace"
                placeholder="e.g. 8f3c1e7a-..."
                value={traceId}
                onChange={(e) => setTraceId(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="slug">Tool slug or path</Label>
              <Input
                id="slug"
                placeholder="merge-pdf"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="since">Since</Label>
              <Input
                id="since"
                type="datetime-local"
                value={since}
                onChange={(e) => setSince(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="until">Until</Label>
              <Input
                id="until"
                type="datetime-local"
                value={until}
                onChange={(e) => setUntil(e.target.value)}
              />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={onlyOpen}
                onChange={(e) => setOnlyOpen(e.target.checked)}
                className="h-4 w-4"
              />
              Only unresolved
            </label>
            <Button size="sm" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={`mr-2 h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setTraceId("");
                setSlug("");
                setSince(defaultSince());
                setUntil(defaultUntil());
                setOnlyOpen(true);
              }}
            >
              <X className="mr-2 h-3.5 w-3.5" />
              Reset
            </Button>
            <span className="ml-auto text-xs text-muted-foreground">
              {isLoading ? "Loading…" : `${rows.length} result${rows.length === 1 ? "" : "s"}`}
            </span>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>Failed to load error reports. {(error as Error).message}</div>
        </div>
      )}

      <div className="space-y-3">
        {isLoading &&
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-lg" />
          ))}

        {!isLoading && rows.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
              <Search className="h-6 w-6" />
              <p className="text-sm">No error reports match these filters.</p>
            </CardContent>
          </Card>
        )}

        {rows.map((r) => (
          <ErrorRowCard key={r.id} row={r} />
        ))}
      </div>
    </div>
  );
}

function ErrorRowCard({ row }: { row: ErrorRow }) {
  const md = (row.metadata ?? {}) as Record<string, unknown>;
  const trace = typeof md.traceId === "string" ? md.traceId : null;
  const path = (md.pathname as string) || (md.url as string) || (md.route as string) || null;
  const src = (md.source as string) || row.service;
  const [expanded, setExpanded] = useState(false);

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={row.resolved ? "secondary" : "destructive"} className="text-[10px]">
                {row.resolved ? "resolved" : "open"}
              </Badge>
              <Badge variant="outline" className="text-[10px]">×{row.count}</Badge>
              <Badge variant="outline" className="text-[10px]">{src}</Badge>
              {trace && (
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                  {trace.slice(0, 12)}…
                </code>
              )}
            </div>
            <p className="mt-2 line-clamp-2 text-sm font-medium text-foreground">{row.message}</p>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {path && <span>path: <code className="font-mono">{path}</code></span>}
              <span>last seen: {new Date(row.last_seen_at).toLocaleString()}</span>
              <span>first seen: {new Date(row.first_seen_at).toLocaleString()}</span>
              <span>fp: <code className="font-mono">{row.fingerprint.slice(0, 10)}</code></span>
            </div>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setExpanded((v) => !v)}>
            {expanded ? "Hide" : "Inspect"}
          </Button>
        </div>

        {expanded && (
          <div className="mt-3 space-y-2 rounded-md border bg-muted/30 p-3">
            {row.stack && (
              <pre className="max-h-64 overflow-auto whitespace-pre-wrap text-[11px] leading-relaxed text-muted-foreground">
                {row.stack}
              </pre>
            )}
            <details>
              <summary className="cursor-pointer text-xs font-medium text-foreground">
                Metadata
              </summary>
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-[11px] leading-relaxed text-muted-foreground">
                {JSON.stringify(row.metadata, null, 2)}
              </pre>
            </details>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
