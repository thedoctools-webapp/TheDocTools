// Phase 7 | Webhook Platform | customer-facing dashboard.
// Subscriptions, endpoint health, delivery log, replay controls and the
// event registry. Secrets are shown exactly once, on create and rotate.
import { useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import {
  Webhook as WebhookIcon, Plus, Play, Pause, Trash2, RotateCw, ShieldCheck,
  Repeat, Activity, AlertTriangle, Copy, Send,
} from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  useWebhookSubscriptions, useWebhookMetrics, useWebhookDeliveries,
  useWebhookEventRegistry, useCreateWebhookSubscription, useWebhookLifecycle,
  useRotateWebhookSecret, useReplayWebhooks,
  type WebhookSubscription, type EndpointHealth,
} from "@/lib/webhooks";

const stateTone: Record<string, string> = {
  healthy: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  degraded: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  unhealthy: "bg-destructive/15 text-destructive border-destructive/30",
  suspended: "bg-destructive/20 text-destructive border-destructive/40",
  unknown: "bg-muted text-muted-foreground border-border",
};

const statusTone: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  paused: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  pending_verification: "bg-primary/15 text-primary border-primary/30",
  suspended: "bg-destructive/15 text-destructive border-destructive/30",
  disabled: "bg-muted text-muted-foreground border-border",
};

function useMyOrgs() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["wh", "my-orgs", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("org_memberships")
        .select("org_id, role, orgs(id, name, slug)")
        .eq("user_id", user!.id);
      if (error) throw new Error(error.message);
      return (data ?? []).map((m) => ({
        id: m.org_id as string,
        role: m.role as string,
        name: (m as { orgs?: { name?: string } }).orgs?.name ?? "Organization",
      }));
    },
  });
}

export default function WebhookPlatform() {
  const { data: orgs = [], isLoading: orgsLoading } = useMyOrgs();
  const [orgId, setOrgId] = useState<string | undefined>();
  const activeOrg = orgId ?? orgs[0]?.id;

  const { data: subsData, isLoading } = useWebhookSubscriptions(activeOrg);
  const { data: metrics } = useWebhookMetrics(activeOrg);
  const [deliveryFilter, setDeliveryFilter] = useState<{ status?: string; subscription_id?: string }>({});
  const { data: deliveries = [] } = useWebhookDeliveries(activeOrg, deliveryFilter);
  const { data: registry = [] } = useWebhookEventRegistry();

  const create = useCreateWebhookSubscription(activeOrg);
  const lifecycle = useWebhookLifecycle(activeOrg);
  const rotate = useRotateWebhookSecret(activeOrg);
  const replay = useReplayWebhooks(activeOrg);

  const [createOpen, setCreateOpen] = useState(false);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "", url: "", description: "", event_types: [] as string[],
    environment: "production" as WebhookSubscription["environment"],
    priority: "standard" as WebhookSubscription["priority"],
    filters: "",
  });

  const subs = subsData?.subscriptions ?? [];
  const health = useMemo(() => {
    const map = new Map<string, EndpointHealth>();
    for (const h of subsData?.health ?? []) map.set(h.subscription_id, h);
    return map;
  }, [subsData]);

  const grouped = useMemo(() => {
    const g = new Map<string, typeof registry>();
    for (const d of registry) {
      const list = g.get(d.category) ?? [];
      list.push(d);
      g.set(d.category, list);
    }
    return [...g.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [registry]);

  const successRate = metrics && metrics.deliveries > 0
    ? Math.round((metrics.succeeded / metrics.deliveries) * 1000) / 10
    : null;

  async function submitCreate() {
    let filters: Record<string, unknown> | undefined;
    if (form.filters.trim()) {
      try { filters = JSON.parse(form.filters); } catch { toast.error("Filters must be valid JSON"); return; }
    }
    if (!form.url.trim() || form.event_types.length === 0) {
      toast.error("Endpoint URL and at least one event type are required");
      return;
    }
    try {
      const res = await create.mutateAsync({
        url: form.url.trim(),
        name: form.name.trim() || undefined,
        description: form.description.trim() || null,
        event_types: form.event_types,
        environment: form.environment,
        priority: form.priority,
        filters,
      });
      setRevealedSecret(res.secret);
      setCreateOpen(false);
      setForm({ name: "", url: "", description: "", event_types: [], environment: "production", priority: "standard", filters: "" });
      toast.success("Subscription created | verify the endpoint to start delivery");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="min-h-dvh bg-background">
      <Helmet>
        <title>Webhook Platform | DocTools</title>
        <meta name="description" content="Manage webhook subscriptions, monitor delivery health, inspect attempts and replay events across your DocTools organization." />
      </Helmet>
      <Header />

      <main className="container mx-auto px-4 py-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold flex items-center gap-3">
              <WebhookIcon className="h-7 w-7 text-primary" aria-hidden="true" />
              Webhook Platform
            </h1>
            <p className="text-muted-foreground mt-1">
              Centralized outbound event delivery | signed, retried, replayable, at-least-once.
            </p>
          </div>
          <div className="flex items-end gap-3">
            <div className="min-w-[200px]">
              <Label className="text-xs text-muted-foreground">Organization</Label>
              <Select value={activeOrg} onValueChange={setOrgId}>
                <SelectTrigger><SelectValue placeholder={orgsLoading ? "Loading..." : "Select organization"} /></SelectTrigger>
                <SelectContent>
                  {orgs.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={() => setCreateOpen(true)} disabled={!activeOrg}>
              <Plus className="h-4 w-4 mr-2" aria-hidden="true" /> New subscription
            </Button>
          </div>
        </div>

        {!activeOrg && !orgsLoading && (
          <Card><CardContent className="py-8 text-center text-muted-foreground">
            You are not a member of any organization yet. Create one to register webhook endpoints.
          </CardContent></Card>
        )}

        {/* --- metrics ------------------------------------------------ */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "Active endpoints", value: metrics?.active_subscriptions ?? 0, icon: WebhookIcon },
            { label: "Deliveries (24h)", value: metrics?.deliveries ?? 0, icon: Send },
            { label: "Success rate", value: successRate === null ? "—" : `${successRate}%`, icon: Activity },
            { label: "Queue depth", value: metrics?.queue_depth ?? 0, icon: Repeat },
            { label: "Dead-lettered", value: metrics?.dead ?? 0, icon: AlertTriangle },
          ].map((m) => (
            <Card key={m.label}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wide text-muted-foreground">{m.label}</span>
                  <m.icon className="h-4 w-4 text-primary" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-bold">{m.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Tabs defaultValue="subscriptions">
          <TabsList>
            <TabsTrigger value="subscriptions">Subscriptions</TabsTrigger>
            <TabsTrigger value="deliveries">Deliveries</TabsTrigger>
            <TabsTrigger value="replay">Replay</TabsTrigger>
            <TabsTrigger value="registry">Event catalog</TabsTrigger>
          </TabsList>

          {/* --- subscriptions --------------------------------------- */}
          <TabsContent value="subscriptions" className="space-y-4 pt-4">
            {isLoading && <p className="text-muted-foreground">Loading subscriptions...</p>}
            {!isLoading && subs.length === 0 && (
              <Card><CardContent className="py-8 text-center text-muted-foreground">
                No subscriptions yet.
              </CardContent></Card>
            )}
            {subs.map((s) => {
              const h = health.get(s.id);
              return (
                <Card key={s.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <CardTitle className="flex items-center gap-2 text-base">
                          {s.name}
                          <Badge variant="outline" className={statusTone[s.status]}>{s.status.replace("_", " ")}</Badge>
                          {h && <Badge variant="outline" className={stateTone[h.state]}>{h.state}</Badge>}
                          <Badge variant="outline">{s.environment}</Badge>
                          <Badge variant="outline">{s.priority}</Badge>
                        </CardTitle>
                        <CardDescription className="truncate font-mono text-xs mt-1">{s.url}</CardDescription>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {!s.verified_at && (
                          <Button size="sm" variant="outline"
                            onClick={() => lifecycle.verify.mutateAsync(s.id).then((r) => {
                              const res = r as { verified: boolean; detail: string };
                              res.verified ? toast.success("Endpoint verified") : toast.error(`Verification failed: ${res.detail}`);
                            }).catch((e) => toast.error((e as Error).message))}>
                            <ShieldCheck className="h-4 w-4 mr-1" aria-hidden="true" /> Verify
                          </Button>
                        )}
                        <Button size="sm" variant="outline"
                          onClick={() => lifecycle.test.mutateAsync(s.id).then(() => toast.success("Test event queued")).catch((e) => toast.error((e as Error).message))}>
                          <Send className="h-4 w-4 mr-1" aria-hidden="true" /> Test
                        </Button>
                        {s.status === "active" ? (
                          <Button size="sm" variant="outline" onClick={() => lifecycle.pause.mutate(s.id)}>
                            <Pause className="h-4 w-4 mr-1" aria-hidden="true" /> Pause
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" onClick={() => lifecycle.resume.mutate(s.id)}>
                            <Play className="h-4 w-4 mr-1" aria-hidden="true" /> Resume
                          </Button>
                        )}
                        <Button size="sm" variant="outline"
                          onClick={() => rotate.mutateAsync(s.id).then((r) => {
                            setRevealedSecret(r.secret);
                            toast.success(`Rotated to key v${r.key_version}. Old key valid 24h.`);
                          }).catch((e) => toast.error((e as Error).message))}>
                          <RotateCw className="h-4 w-4 mr-1" aria-hidden="true" /> Rotate secret
                        </Button>
                        <Button size="sm" variant="destructive"
                          onClick={() => lifecycle.remove.mutate(s.id)}>
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          <span className="sr-only">Delete subscription</span>
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap gap-1">
                      {s.event_types.slice(0, 12).map((t) => (
                        <Badge key={t} variant="secondary" className="font-mono text-[10px]">{t}</Badge>
                      ))}
                      {s.event_types.length > 12 && (
                        <Badge variant="secondary">+{s.event_types.length - 12} more</Badge>
                      )}
                    </div>
                    <div className="grid gap-3 text-sm sm:grid-cols-4">
                      <Metric label="Success rate" value={h?.success_rate != null ? `${h.success_rate}%` : "—"} />
                      <Metric label="P95 latency" value={h?.p95_latency_ms != null ? `${h.p95_latency_ms} ms` : "—"} />
                      <Metric label="Retries" value={String(h?.retries ?? 0)} />
                      <Metric label="Consecutive failures" value={String(h?.consecutive_failures ?? 0)} />
                    </div>
                    {s.suspend_reason && (
                      <p className="text-sm text-destructive flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4" aria-hidden="true" /> {s.suspend_reason}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          {/* --- deliveries ------------------------------------------ */}
          <TabsContent value="deliveries" className="space-y-4 pt-4">
            <div className="flex flex-wrap gap-3">
              <Select
                value={deliveryFilter.status ?? "all"}
                onValueChange={(v) => setDeliveryFilter((f) => ({ ...f, status: v === "all" ? undefined : v }))}
              >
                <SelectTrigger className="w-[180px]"><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  {["all", "queued", "delivering", "succeeded", "failed", "dead", "canceled"].map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={deliveryFilter.subscription_id ?? "all"}
                onValueChange={(v) => setDeliveryFilter((f) => ({ ...f, subscription_id: v === "all" ? undefined : v }))}
              >
                <SelectTrigger className="w-[240px]"><SelectValue placeholder="Subscription" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All subscriptions</SelectItem>
                  {subs.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Card>
              <CardContent className="p-0">
                <ScrollArea className="h-[520px]">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-card">
                      <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                        <th className="p-3">Event</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Attempt</th>
                        <th className="p-3">HTTP</th>
                        <th className="p-3">Latency</th>
                        <th className="p-3">Error</th>
                        <th className="p-3">When</th>
                        <th className="p-3 text-right">Replay</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deliveries.map((d) => (
                        <tr key={d.id} className="border-b last:border-0">
                          <td className="p-3 font-mono text-xs">{d.event_type}</td>
                          <td className="p-3">
                            <Badge variant="outline" className={
                              d.status === "succeeded" ? stateTone.healthy
                                : d.status === "dead" ? stateTone.unhealthy
                                : d.status === "failed" ? stateTone.degraded : stateTone.unknown
                            }>{d.status}</Badge>
                          </td>
                          <td className="p-3">{d.attempt}/{d.max_attempts}</td>
                          <td className="p-3">{d.http_status ?? "—"}</td>
                          <td className="p-3">{d.latency_ms != null ? `${d.latency_ms} ms` : "—"}</td>
                          <td className="p-3 max-w-[220px] truncate text-muted-foreground">
                            {d.error_class ? `${d.error_class}: ${d.last_error ?? ""}` : "—"}
                          </td>
                          <td className="p-3 text-muted-foreground">
                            {formatDistanceToNow(new Date(d.created_at), { addSuffix: true })}
                          </td>
                          <td className="p-3 text-right">
                            <Button size="sm" variant="ghost"
                              onClick={() => replay.mutateAsync({ mode: "delivery", delivery_id: d.id })
                                .then((r) => toast.success(`Queued ${r.replay.created_count} replay delivery`))
                                .catch((e) => toast.error((e as Error).message))}>
                              <Repeat className="h-4 w-4" aria-hidden="true" />
                              <span className="sr-only">Replay delivery</span>
                            </Button>
                          </td>
                        </tr>
                      ))}
                      {deliveries.length === 0 && (
                        <tr><td colSpan={8} className="p-8 text-center text-muted-foreground">No deliveries match these filters.</td></tr>
                      )}
                    </tbody>
                  </table>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          {/* --- replay --------------------------------------------- */}
          <TabsContent value="replay" className="pt-4">
            <ReplayPanel
              subs={subs}
              registry={registry}
              onReplay={(input) => replay.mutateAsync(input)
                .then((r) => toast.success(`Queued ${r.replay.created_count} replay deliveries`))
                .catch((e) => toast.error((e as Error).message))}
            />
          </TabsContent>

          {/* --- registry ------------------------------------------- */}
          <TabsContent value="registry" className="space-y-4 pt-4">
            {grouped.map(([category, defs]) => (
              <Card key={category}>
                <CardHeader><CardTitle className="text-base capitalize">{category}</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {defs.map((d) => (
                    <div key={d.event_type} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-0">
                      <code className="text-xs">{d.event_type}</code>
                      <span className="text-sm text-muted-foreground flex-1 min-w-[200px]">{d.description}</span>
                      <Badge variant="outline">v{d.version}</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </main>

      {/* --- create dialog ---------------------------------------- */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>New webhook subscription</DialogTitle>
            <DialogDescription>
              Delivery starts after the endpoint is verified. We sign every request with HMAC-SHA256.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="wh-name">Name</Label>
                <Input id="wh-name" value={form.name} maxLength={120}
                  onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Production integration" />
              </div>
              <div>
                <Label htmlFor="wh-url">Endpoint URL</Label>
                <Input id="wh-url" value={form.url} maxLength={2000}
                  onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://api.example.com/hooks/doctools" />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Environment</Label>
                <Select value={form.environment} onValueChange={(v) => setForm({ ...form, environment: v as typeof form.environment })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["production", "staging", "development"].map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Priority</Label>
                <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v as typeof form.priority })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["high", "standard", "low"].map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor="wh-filters">Filters (JSON, optional)</Label>
              <Textarea id="wh-filters" rows={3} value={form.filters} maxLength={2000}
                onChange={(e) => setForm({ ...form, filters: e.target.value })}
                placeholder={`{"environment":"production","tool_slug":["pdf-merge","split-pdf"]}`} />
              <p className="text-xs text-muted-foreground mt-1">
                Matched against event fields, data and metadata before any delivery job is created. Arrays mean "any of".
              </p>
            </div>
            <div>
              <Label>Event types</Label>
              <ScrollArea className="h-48 rounded-md border p-3 mt-1">
                {grouped.map(([category, defs]) => (
                  <div key={category} className="mb-3">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">{category}</p>
                    {defs.map((d) => (
                      <label key={d.event_type} className="flex items-center gap-2 py-1 text-sm">
                        <Checkbox
                          checked={form.event_types.includes(d.event_type)}
                          onCheckedChange={(c) => setForm((f) => ({
                            ...f,
                            event_types: c
                              ? [...f.event_types, d.event_type]
                              : f.event_types.filter((t) => t !== d.event_type),
                          }))}
                        />
                        <code className="text-xs">{d.event_type}</code>
                      </label>
                    ))}
                  </div>
                ))}
              </ScrollArea>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={submitCreate} disabled={create.isPending}>
              {create.isPending ? "Creating..." : "Create subscription"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* --- one-time secret -------------------------------------- */}
      <Dialog open={!!revealedSecret} onOpenChange={(o) => !o && setRevealedSecret(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Signing secret</DialogTitle>
            <DialogDescription>
              Copy this now. It is shown once and never retrievable again.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <code className="flex-1 break-all rounded-md bg-muted p-3 text-xs">{revealedSecret}</code>
            <Button size="icon" variant="outline" aria-label="Copy signing secret" onClick={() => {
              navigator.clipboard.writeText(revealedSecret ?? "");
              toast.success("Secret copied");
            }}>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only">Copy secret</span>
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setRevealedSecret(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="font-semibold">{value}</p>
    </div>
  );
}

function ReplayPanel({
  subs, registry, onReplay,
}: {
  subs: WebhookSubscription[];
  registry: { event_type: string }[];
  onReplay: (input: {
    mode: "event" | "delivery" | "failed" | "subscription" | "event_type" | "time_range";
    subscription_id?: string | null;
    event_id?: string | null;
    event_type?: string | null;
    from_ts?: string | null;
    to_ts?: string | null;
    limit?: number;
  }) => Promise<unknown>;
}) {
  const [mode, setMode] = useState<"failed" | "event" | "subscription" | "event_type" | "time_range">("failed");
  const [subscriptionId, setSubscriptionId] = useState<string>("");
  const [eventId, setEventId] = useState("");
  const [eventType, setEventType] = useState("");
  const [fromTs, setFromTs] = useState("");
  const [toTs, setToTs] = useState("");
  const [limit, setLimit] = useState(200);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Replay events</CardTitle>
        <CardDescription>
          Replays create new delivery attempts. Original event history and prior attempts are preserved.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <Label>Mode</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as typeof mode)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="failed">Failed and dead-lettered</SelectItem>
                <SelectItem value="event">Single event</SelectItem>
                <SelectItem value="subscription">Entire subscription</SelectItem>
                <SelectItem value="event_type">By event type</SelectItem>
                <SelectItem value="time_range">By time range</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Subscription (optional)</Label>
            <Select value={subscriptionId || "all"} onValueChange={(v) => setSubscriptionId(v === "all" ? "" : v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All subscriptions</SelectItem>
                {subs.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="wh-limit">Max deliveries</Label>
            <Input id="wh-limit" type="number" min={1} max={5000} value={limit}
              onChange={(e) => setLimit(Number(e.target.value))} />
          </div>
          {mode === "event" && (
            <div>
              <Label htmlFor="wh-event-id">Event ID</Label>
              <Input id="wh-event-id" value={eventId} onChange={(e) => setEventId(e.target.value)} placeholder="uuid" />
            </div>
          )}
          {mode === "event_type" && (
            <div>
              <Label>Event type</Label>
              <Select value={eventType} onValueChange={setEventType}>
                <SelectTrigger><SelectValue placeholder="Select event" /></SelectTrigger>
                <SelectContent>
                  {registry.map((r) => <SelectItem key={r.event_type} value={r.event_type}>{r.event_type}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          {mode === "time_range" && (
            <>
              <div>
                <Label htmlFor="wh-from">From</Label>
                <Input id="wh-from" type="datetime-local" value={fromTs} onChange={(e) => setFromTs(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="wh-to">To</Label>
                <Input id="wh-to" type="datetime-local" value={toTs} onChange={(e) => setToTs(e.target.value)} />
              </div>
            </>
          )}
        </div>
        <Button onClick={() => onReplay({
          mode,
          subscription_id: subscriptionId || null,
          event_id: mode === "event" ? (eventId || null) : null,
          event_type: mode === "event_type" ? (eventType || null) : null,
          from_ts: mode === "time_range" && fromTs ? new Date(fromTs).toISOString() : null,
          to_ts: mode === "time_range" && toTs ? new Date(toTs).toISOString() : null,
          limit,
        })}>
          <Repeat className="h-4 w-4 mr-2" aria-hidden="true" /> Queue replay
        </Button>
      </CardContent>
    </Card>
  );
}
