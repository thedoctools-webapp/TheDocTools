// Workspace outbound webhooks manager. Owners/admins can register URLs to receive
// event notifications, rotate signing secrets, and inspect recent deliveries.
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useWorkspace } from "@/hooks/useWorkspace";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Webhook as WebhookIcon, Plus, Trash2, Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";

interface Webhook {
  id: string;
  url: string;
  description: string | null;
  events: string[] | null;
  secret: string;
  is_active: boolean;
  created_at: string;
}

interface Delivery {
  id: string;
  webhook_id: string;
  event: string;
  response_status: number | null;
  attempts: number;
  delivered_at: string | null;
  created_at: string;
}

const EVENT_OPTIONS = [
  "project.created",
  "project.updated",
  "file.uploaded",
  "ai_run.succeeded",
  "ai_run.failed",
  "member.invited",
  "member.removed",
];

function genSecret() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return "whsec_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export default function Webhooks() {
  const { user, loading: authLoading } = useAuth();
  const { workspace, loading: wsLoading } = useWorkspace();
  const [hooks, setHooks] = useState<Webhook[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [desc, setDesc] = useState("");
  const [events, setEvents] = useState<string[]>([]);

  const refresh = async (wsId: string) => {
    const [{ data: hs }, { data: ds }] = await Promise.all([
      supabase
        .from("webhooks")
        .select("id, url, description, events, secret, is_active, created_at")
        .eq("workspace_id", wsId)
        .order("created_at", { ascending: false }),
      supabase
        .from("webhook_deliveries")
        .select("id, webhook_id, event, response_status, attempts, delivered_at, created_at")
        .order("created_at", { ascending: false })
        .limit(30),
    ]);
    setHooks((hs as Webhook[]) ?? []);
    setDeliveries((ds as Delivery[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    if (!workspace) return;
    refresh(workspace.id);
  }, [workspace]);

  if (authLoading || wsLoading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const createHook = async () => {
    if (!workspace || !url.trim() || !user) return;
    try {
      new URL(url);
    } catch {
      toast.error("Invalid URL");
      return;
    }
    const { error } = await supabase.from("webhooks").insert({
      workspace_id: workspace.id,
      url: url.trim(),
      description: desc.trim() || null,
      events: events.length ? events : null,
      secret: genSecret(),
      is_active: true,
      created_by: user.id,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setUrl(""); setDesc(""); setEvents([]); setCreateOpen(false);
    await refresh(workspace.id);
    toast.success("Webhook created");
  };

  const toggleActive = async (h: Webhook) => {
    await supabase.from("webhooks").update({ is_active: !h.is_active }).eq("id", h.id);
    if (workspace) refresh(workspace.id);
  };

  const rotate = async (h: Webhook) => {
    const { error } = await supabase.from("webhooks").update({ secret: genSecret() }).eq("id", h.id);
    if (error) { toast.error(error.message); return; }
    if (workspace) refresh(workspace.id);
    toast.success("Signing secret rotated");
  };

  const remove = async (h: Webhook) => {
    if (!confirm("Delete this webhook? This cannot be undone.")) return;
    await supabase.from("webhooks").delete().eq("id", h.id);
    if (workspace) refresh(workspace.id);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-10">
        <div className="container max-w-4xl space-y-6">
          <div className="flex items-end justify-between">
            <div>
              <h1 className="font-display text-3xl font-bold flex items-center gap-2">
                <WebhookIcon className="h-7 w-7 text-primary" /> Webhooks
              </h1>
              <p className="text-muted-foreground mt-1">
                Receive HMAC-signed event payloads at your endpoints.
              </p>
            </div>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1 h-4 w-4" /> New webhook
            </Button>
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Endpoints ({hooks.length})</CardTitle>
              <CardDescription>
                Verify signatures with the <code>X-Signature</code> header (HMAC-SHA256 of body using the secret).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <Skeleton className="h-24 w-full" />
              ) : hooks.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">No webhooks yet.</p>
              ) : (
                <ul className="divide-y">
                  {hooks.map((h) => (
                    <li key={h.id} className="py-3">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <code className="text-sm truncate">{h.url}</code>
                            <Badge variant={h.is_active ? "default" : "secondary"}>
                              {h.is_active ? "active" : "paused"}
                            </Badge>
                          </div>
                          {h.description && <p className="mt-1 text-xs text-muted-foreground">{h.description}</p>}
                          {h.events && h.events.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {h.events.map((e) => (
                                <Badge key={e} variant="outline" className="text-[10px]">{e}</Badge>
                              ))}
                            </div>
                          )}
                          <div className="mt-2 flex items-center gap-2">
                            <code className="text-[11px] bg-muted/50 px-1.5 py-0.5 rounded truncate max-w-[280px]">
                              {h.secret.slice(0, 14)}...
                            </code>
                            <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { navigator.clipboard.writeText(h.secret); toast.success("Secret copied"); }} aria-label="Copy webhook secret">
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" onClick={() => toggleActive(h)} aria-label={h.is_active ? "Pause" : "Activate"} title={h.is_active ? "Pause" : "Activate"}>
                            <div className={`h-2 w-2 rounded-full ${h.is_active ? "bg-success" : "bg-muted-foreground"}`} aria-hidden="true" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => rotate(h)} aria-label="Rotate secret" title="Rotate secret">
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => remove(h)} aria-label="Delete" title="Delete">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Recent deliveries</CardTitle>
              <CardDescription>Latest 30 dispatch attempts across all endpoints.</CardDescription>
            </CardHeader>
            <CardContent>
              {deliveries.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">No deliveries yet.</p>
              ) : (
                <ul className="divide-y text-sm">
                  {deliveries.map((d) => {
                    const ok = d.response_status && d.response_status >= 200 && d.response_status < 300;
                    return (
                      <li key={d.id} className="py-2 flex items-center gap-3">
                        <Badge variant={ok ? "default" : "destructive"} className="font-mono text-[10px]">
                          {d.response_status ?? "?"}
                        </Badge>
                        <code className="text-xs">{d.event}</code>
                        <span className="text-xs text-muted-foreground">attempts: {d.attempts}</span>
                        <span className="ml-auto text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(d.created_at), { addSuffix: true })}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New webhook</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="https://example.com/webhooks/doctools" value={url} onChange={(e) => setUrl(e.target.value)} />
            <Input placeholder="Description (optional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-2">Events (empty = all)</div>
              <div className="grid grid-cols-2 gap-2">
                {EVENT_OPTIONS.map((e) => (
                  <label key={e} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={events.includes(e)}
                      onCheckedChange={(v) =>
                        setEvents((prev) => v ? [...prev, e] : prev.filter((x) => x !== e))
                      }
                    />
                    <code className="text-xs">{e}</code>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={createHook} disabled={!url.trim()}>Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
