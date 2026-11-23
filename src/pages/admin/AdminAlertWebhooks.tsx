// Wave W | /admin/alerts/webhooks - Slack / generic webhook fan-out targets
// for critical error-group alerts. Admin-only via RLS + AdminRoute.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

type Hook = {
  id: string;
  name: string;
  url: string;
  kind: "slack" | "generic";
  enabled: boolean;
  min_level: "error" | "critical";
  secret_header: string | null;
  secret_value: string | null;
  created_at: string;
  auto_disable_threshold: number | null;
  consecutive_dead: number | null;
  disabled_reason: string | null;
  disabled_at: string | null;
  rate_limit_per_minute: number | null;
};

type Delivery = {
  id: string;
  webhook_id: string;
  service: string | null;
  kind: string;
  level: string;
  status: string;
  response_status: number | null;
  error: string | null;
  duration_ms: number | null;
  created_at: string;
  attempt: number | null;
  max_attempts: number | null;
  next_retry_at: string | null;
};

const EMPTY: {
  name: string;
  url: string;
  kind: "slack" | "generic";
  enabled: boolean;
  min_level: "error" | "critical";
  secret_header: string;
  secret_value: string;
  auto_disable_threshold: number;
  rate_limit_per_minute: number;
} = {
  name: "",
  url: "",
  kind: "slack",
  enabled: true,
  min_level: "critical",
  secret_header: "",
  secret_value: "",
  auto_disable_threshold: 5,
  rate_limit_per_minute: 0,
};

export default function AdminAlertWebhooks() {
  const [rows, setRows] = useState<Hook[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loadingDeliveries, setLoadingDeliveries] = useState(false);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("admin_alert_webhooks")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    else setRows((data ?? []) as Hook[]);
    setLoading(false);
  }

  async function loadDeliveries() {
    setLoadingDeliveries(true);
    const { data, error } = await supabase
      .from("admin_alert_webhook_deliveries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) toast.error(error.message);
    else setDeliveries((data ?? []) as Delivery[]);
    setLoadingDeliveries(false);
  }

  useEffect(() => { load(); loadDeliveries(); }, []);

  async function create() {
    if (!form.name.trim() || !form.url.trim()) {
      toast.error("Name and URL required");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("admin_alert_webhooks").insert({
      name: form.name.trim(),
      url: form.url.trim(),
      kind: form.kind,
      enabled: form.enabled,
      min_level: form.min_level,
      secret_header: form.secret_header.trim() || null,
      secret_value: form.secret_value.trim() || null,
      auto_disable_threshold: Math.max(0, form.auto_disable_threshold | 0),
      rate_limit_per_minute: Math.max(0, form.rate_limit_per_minute | 0),
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Webhook added");
    setForm(EMPTY);
    load();
  }

  async function toggle(row: Hook) {
    // Wave AB | re-enabling a webhook clears the auto-disable audit trail
    // and resets the consecutive-dead streak so it starts fresh.
    const patch: {
      enabled: boolean;
      consecutive_dead?: number;
      disabled_reason?: null;
      disabled_at?: null;
    } = { enabled: !row.enabled };
    if (!row.enabled) {
      patch.consecutive_dead = 0;
      patch.disabled_reason = null;
      patch.disabled_at = null;
    }
    const { error } = await supabase
      .from("admin_alert_webhooks")
      .update(patch)
      .eq("id", row.id);
    if (error) return toast.error(error.message);
    load();
  }

  async function remove(row: Hook) {
    if (!confirm(`Delete webhook "${row.name}"?`)) return;
    const { error } = await supabase.from("admin_alert_webhooks").delete().eq("id", row.id);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    load();
  }

  async function test(row: Hook) {
    try {
      const payload = row.kind === "slack"
        ? { text: `:white_check_mark: DocTools test alert from "${row.name}"` }
        : { source: "doctools.alerts", kind: "test", message: `Test from "${row.name}"` };
      const res = await fetch(row.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(row.secret_header && row.secret_value
            ? { [row.secret_header]: row.secret_value }
            : {}),
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) toast.success("Test delivered");
      else toast.error(`Failed: HTTP ${res.status}`);
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  async function replay(d: Delivery) {
    // Wave Z | requeue a dead/failed delivery so the retry pump picks it up
    // on its next tick. Resets attempt so it gets fresh backoff budget.
    const { error } = await supabase
      .from("admin_alert_webhook_deliveries")
      .update({
        status: "failed",
        attempt: 0,
        next_retry_at: new Date().toISOString(),
      })
      .eq("id", d.id);
    if (error) return toast.error(error.message);
    toast.success("Requeued for retry");
    loadDeliveries();
  }

  async function replayAllForHook(hookId: string, hookName: string) {
    // Wave AA | bulk requeue every failed / dead delivery for a webhook.
    const { data, error } = await supabase
      .from("admin_alert_webhook_deliveries")
      .update({
        status: "failed",
        attempt: 0,
        next_retry_at: new Date().toISOString(),
      })
      .eq("webhook_id", hookId)
      .in("status", ["failed", "dead"])
      .select("id");
    if (error) return toast.error(error.message);
    toast.success(`Requeued ${data?.length ?? 0} for "${hookName}"`);
    loadDeliveries();
  }


  return (
    <div className="container mx-auto max-w-5xl p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Alert Webhooks</h1>
        <p className="text-sm text-muted-foreground">
          Fan out critical error-group alerts to Slack or a generic HTTPS endpoint.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle>Add destination</CardTitle></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <Label>Name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="On-call Slack" />
          </div>
          <div className="space-y-1">
            <Label>URL</Label>
            <Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://hooks.slack.com/services/..." />
          </div>
          <div className="space-y-1">
            <Label>Kind</Label>
            <Select value={form.kind} onValueChange={(v) => setForm({ ...form, kind: v as "slack" | "generic" })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="slack">Slack (incoming webhook)</SelectItem>
                <SelectItem value="generic">Generic JSON POST</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Minimum level</Label>
            <Select value={form.min_level} onValueChange={(v) => setForm({ ...form, min_level: v as "error" | "critical" })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="critical">Critical only</SelectItem>
                <SelectItem value="error">Error and above</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Secret header (optional)</Label>
            <Input value={form.secret_header} onChange={(e) => setForm({ ...form, secret_header: e.target.value })} placeholder="Authorization" />
          </div>
          <div className="space-y-1">
            <Label>Secret value (optional)</Label>
            <Input value={form.secret_value} onChange={(e) => setForm({ ...form, secret_value: e.target.value })} placeholder="Bearer ..." />
          </div>
          <div className="space-y-1">
            <Label>Auto-disable after N consecutive dead deliveries</Label>
            <Input
              type="number"
              min={0}
              value={form.auto_disable_threshold}
              onChange={(e) => setForm({ ...form, auto_disable_threshold: Number(e.target.value) || 0 })}
              placeholder="5 (0 to disable)"
            />
          </div>
          <div className="space-y-1">
            <Label>Rate limit (alerts per minute, 0 = unlimited)</Label>
            <Input
              type="number"
              min={0}
              value={form.rate_limit_per_minute}
              onChange={(e) => setForm({ ...form, rate_limit_per_minute: Number(e.target.value) || 0 })}
              placeholder="0"
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={form.enabled} onCheckedChange={(v) => setForm({ ...form, enabled: v })} />
            <Label>Enabled</Label>
          </div>
          <div className="md:col-span-2">
            <Button onClick={create} disabled={saving}>{saving ? "Saving..." : "Add webhook"}</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Destinations</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-sm text-muted-foreground">Loading...</div>
          ) : rows.length === 0 ? (
            <div className="text-sm text-muted-foreground">No webhooks configured.</div>
          ) : (
            <div className="space-y-2">
              {rows.map((r) => (
                <div key={r.id} className="flex items-center gap-3 rounded border p-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium">{r.name}</span>
                      <Badge variant={r.kind === "slack" ? "default" : "secondary"}>{r.kind}</Badge>
                      <Badge variant="outline">{r.min_level}</Badge>
                      {!r.enabled && <Badge variant="destructive">disabled</Badge>}
                      {(r.rate_limit_per_minute ?? 0) > 0 && (
                        <Badge variant="outline" title="Max alerts per minute">
                          {r.rate_limit_per_minute}/min
                        </Badge>
                      )}
                      {(r.consecutive_dead ?? 0) > 0 && r.enabled && (
                        <Badge variant="outline" title="Consecutive dead deliveries">
                          streak {r.consecutive_dead}/{r.auto_disable_threshold ?? 5}
                        </Badge>
                      )}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">{r.url}</div>
                    {!r.enabled && r.disabled_reason && (
                      <div className="text-xs text-destructive mt-1">
                        {r.disabled_reason}
                        {r.disabled_at ? ` | ${new Date(r.disabled_at).toLocaleString()}` : ""}
                      </div>
                    )}
                  </div>
                  <Button size="sm" variant="outline" onClick={() => test(r)}>Test</Button>
                  <Button size="sm" variant="outline" onClick={() => replayAllForHook(r.id, r.name)}>
                    Replay failed
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => toggle(r)}>
                    {r.enabled ? "Disable" : "Enable"}
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => remove(r)}>Delete</Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent deliveries</CardTitle>
          <Button size="sm" variant="outline" onClick={loadDeliveries} disabled={loadingDeliveries}>
            {loadingDeliveries ? "Loading..." : "Refresh"}
          </Button>
        </CardHeader>
        <CardContent>
          {deliveries.length === 0 ? (
            <div className="text-sm text-muted-foreground">No deliveries yet.</div>
          ) : (
            <div className="space-y-1 text-sm">
              {deliveries.map((d) => {
                const hook = rows.find((r) => r.id === d.webhook_id);
                return (
                  <div key={d.id} className="flex items-center gap-3 rounded border px-3 py-2">
                    <Badge variant={d.status === "ok" ? "default" : d.status === "rate_limited" ? "secondary" : "destructive"}>{d.status}</Badge>
                    <span className="text-xs text-muted-foreground w-40 truncate">{hook?.name ?? d.webhook_id.slice(0, 8)}</span>
                    <span className="text-xs w-24">{d.level}</span>
                    <span className="text-xs w-24">{d.response_status ?? "-"}</span>
                    <span className="text-xs w-20">{d.duration_ms ? `${d.duration_ms}ms` : "-"}</span>
                    <span className="text-xs w-16 text-muted-foreground">
                      {d.attempt && d.max_attempts ? `${d.attempt}/${d.max_attempts}` : "-"}
                    </span>
                    <span className="flex-1 truncate text-xs text-muted-foreground">
                      {d.next_retry_at && d.status === "failed"
                        ? `retry ${new Date(d.next_retry_at).toLocaleTimeString()}`
                        : (d.error ?? d.service ?? "")}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(d.created_at).toLocaleString()}
                    </span>
                    {(d.status === "failed" || d.status === "dead") && (
                      <Button size="sm" variant="outline" onClick={() => replay(d)}>
                        Replay
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
