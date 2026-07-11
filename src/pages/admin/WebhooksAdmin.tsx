// Webhooks admin: list, create, toggle, delete outbound webhooks for the current workspace,
// and view recent deliveries with replay via the webhook-dispatch edge function.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Webhook, Plus, Trash2, RotateCw, Copy } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import PageSkeleton from "@/components/PageSkeleton";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";

interface Hook {
  id: string;
  workspace_id: string;
  url: string;
  description: string | null;
  events: string[];
  secret: string;
  is_active: boolean;
  created_at: string;
}

interface Delivery {
  id: string;
  webhook_id: string;
  event: string;
  status: string;
  response_code: number | null;
  response_body: string | null;
  attempt: number;
  created_at: string;
}

const EVENTS = ["tool.run.completed", "ai.run.finished", "workspace.member.invited", "billing.subscription.updated"];

export default function WebhooksAdmin() {
  const { workspace, loading: wsLoading } = useWorkspace();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ url: "", description: "", events: [] as string[], secret: "" });

  const wsId = workspace?.id;

  const { data: hooks = [], isLoading } = useQuery({
    queryKey: ["webhooks", wsId],
    enabled: !!wsId,
    queryFn: async () => {
      const { data, error } = await supabase.from("webhooks").select("*").eq("workspace_id", wsId!).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Hook[];
    },
  });

  const { data: deliveries = [] } = useQuery({
    queryKey: ["webhook-deliveries", wsId],
    enabled: !!wsId && hooks.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("webhook_deliveries")
        .select("*")
        .in("webhook_id", hooks.map((h) => h.id))
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as unknown as Delivery[];
    },
  });

  const createMut = useMutation({
    mutationFn: async () => {
      if (!wsId) throw new Error("no workspace");
      const secret = form.secret || crypto.randomUUID().replace(/-/g, "");
      const { error } = await (supabase as any).from("webhooks").insert({
        workspace_id: wsId,
        url: form.url,
        description: form.description || null,
        events: form.events,
        secret,
        is_active: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Webhook created");
      setOpen(false);
      setForm({ url: "", description: "", events: [], secret: "" });
      qc.invalidateQueries({ queryKey: ["webhooks", wsId] });
    },
    onError: (e: any) => toast.error(e.message ?? "Failed"),
  });

  const toggleMut = useMutation({
    mutationFn: async (h: Hook) => {
      const { error } = await supabase.from("webhooks").update({ is_active: !h.is_active }).eq("id", h.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["webhooks", wsId] }),
  });

  const delMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("webhooks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["webhooks", wsId] }),
  });

  const replay = async (d: Delivery) => {
    try {
      await supabase.functions.invoke("webhook-dispatch", {
        body: { webhook_id: d.webhook_id, event: d.event, replay_of: d.id },
      });
      toast.success("Replay queued");
      qc.invalidateQueries({ queryKey: ["webhook-deliveries", wsId] });
    } catch (e: any) {
      toast.error(e.message ?? "Failed to replay");
    }
  };

  if (wsLoading || isLoading) return <PageSkeleton />;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-5xl space-y-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h1 className="font-display text-3xl font-bold flex items-center gap-2">
                  <Webhook className="h-8 w-8" /> Webhooks
                </h1>
                <p className="text-muted-foreground mt-1">
                  Send events from this workspace to your endpoints. Signed with HMAC via the shared secret.
                </p>
              </div>
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger asChild>
                  <Button className="gap-2"><Plus className="h-4 w-4" /> New webhook</Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <DialogHeader><DialogTitle>Add webhook</DialogTitle></DialogHeader>
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="wh-url">Endpoint URL</Label>
                      <Input id="wh-url" placeholder="https://api.example.com/hooks/doctools" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="wh-desc">Description (optional)</Label>
                      <Input id="wh-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Events</Label>
                      <div className="grid grid-cols-1 gap-1.5">
                        {EVENTS.map((ev) => (
                          <label key={ev} className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={form.events.includes(ev)}
                              onChange={(e) =>
                                setForm({
                                  ...form,
                                  events: e.target.checked ? [...form.events, ev] : form.events.filter((x) => x !== ev),
                                })
                              }
                            />
                            <code>{ev}</code>
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="wh-secret">Signing secret (leave blank to auto-generate)</Label>
                      <Input id="wh-secret" value={form.secret} onChange={(e) => setForm({ ...form, secret: e.target.value })} />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={() => createMut.mutate()} disabled={!form.url || form.events.length === 0 || createMut.isPending}>
                      Create
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Endpoints ({hooks.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {hooks.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-8 text-center">No webhooks yet.</p>
                ) : (
                  <ul className="divide-y">
                    {hooks.map((h) => (
                      <li key={h.id} className="py-3 flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm truncate">{h.url}</span>
                            {!h.is_active && <Badge variant="secondary">Paused</Badge>}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-1">
                            {h.events.map((e) => <Badge key={e} variant="outline" className="text-[10px]">{e}</Badge>)}
                          </div>
                        </div>
                        <Button
                          variant="ghost" size="icon"
                          onClick={() => { navigator.clipboard.writeText(h.secret); toast.success("Secret copied"); }}
                          aria-label="Copy secret"
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Switch checked={h.is_active} onCheckedChange={() => toggleMut.mutate(h)} />
                        <Button variant="ghost" size="icon" onClick={() = aria-label="Delete webhook"> { if (confirm(`Delete ${h.url}?`)) delMut.mutate(h.id); }}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Recent deliveries</CardTitle>
                <CardDescription>Last 50 attempts across all webhooks.</CardDescription>
              </CardHeader>
              <CardContent>
                {deliveries.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-8 text-center">No deliveries yet.</p>
                ) : (
                  <ul className="divide-y">
                    {deliveries.map((d) => (
                      <li key={d.id} className="py-2 flex items-center gap-3 text-sm">
                        <Badge variant={d.status === "success" ? "default" : "destructive"}>
                          {d.response_code ?? d.status}
                        </Badge>
                        <code className="text-xs">{d.event}</code>
                        <span className="text-xs text-muted-foreground">attempt {d.attempt}</span>
                        <span className="ml-auto text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(d.created_at), { addSuffix: true })}
                        </span>
                        <Button variant="ghost" size="icon" onClick={() => replay(d)} aria-label="Replay">
                          <RotateCw className="h-4 w-4" />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
