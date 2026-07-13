import { useParams } from "react-router-dom";
import { useState } from "react";
import { Plus, Trash2, Copy, RefreshCw, Send, RotateCw, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useWebhooks,
  useWebhookDeliveries,
  useCreateWebhook,
  useDeleteWebhook,
  useUpdateWebhook,
  useRotateWebhookSecret,
  useTestWebhook,
  useReplayDelivery,
} from "@/hooks/admin/useWebhooks";
import { toast } from "@/hooks/use-toast";

const EVENT_CATALOG: { group: string; events: string[] }[] = [
  {
    group: "User lifecycle",
    events: ["user.created", "user.updated", "user.deleted", "profile.updated"],
  },
  {
    group: "Membership & roles",
    events: [
      "org.membership.added",
      "org.membership.removed",
      "role.assigned",
      "role.revoked",
      "invitation.sent",
      "invitation.accepted",
      "invitation.revoked",
    ],
  },
  {
    group: "Security",
    events: [
      "login.succeeded",
      "login.failed",
      "password.changed",
      "mfa.enabled",
      "mfa.disabled",
      "refresh.reuse_detected",
      "device.new",
      "device.blocked",
      "suspicious.activity",
    ],
  },
  {
    group: "SCIM",
    events: [
      "scim.user.provisioned",
      "scim.user.updated",
      "scim.user.deprovisioned",
      "scim.group.created",
      "scim.group.updated",
      "scim.group.deleted",
    ],
  },
  {
    group: "Admin & audit",
    events: [
      "org.created",
      "org.suspended",
      "org.deleted",
      "impersonation.started",
      "impersonation.ended",
      "admin.config.changed",
    ],
  },
];

function deliveryBadge(d: { status: string; response_status: number | null }) {
  if (d.status === "delivered") return <Badge>Delivered</Badge>;
  if (d.status === "dead_letter") return <Badge variant="destructive">Dead letter</Badge>;
  if (d.status === "in_flight") return <Badge variant="secondary">In flight</Badge>;
  if (d.status === "failed") return <Badge variant="destructive">Failed</Badge>;
  return <Badge variant="outline">{d.status}</Badge>;
}

export default function WebhooksPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const { data: webhooks, isLoading } = useWebhooks(orgId);
  const { data: deliveries } = useWebhookDeliveries(orgId);
  const create = useCreateWebhook(orgId);
  const update = useUpdateWebhook(orgId);
  const del = useDeleteWebhook(orgId);
  const rotate = useRotateWebhookSecret(orgId);
  const test = useTestWebhook(orgId);
  const replay = useReplayDelivery(orgId);

  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [desc, setDesc] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [digestMode, setDigestMode] = useState<"immediate" | "hourly" | "daily">("immediate");
  const [digestTopics, setDigestTopics] = useState<string[]>([]);
  const [issued, setIssued] = useState<{ secret: string } | null>(null);

  const toggle = (e: string) =>
    setSelected((prev) => (prev.includes(e) ? prev.filter((x) => x !== e) : [...prev, e]));

  const submit = async () => {
    if (!/^https:\/\//i.test(url) || selected.length === 0) return;
    try {
      const res = await create.mutateAsync({
        url,
        events: selected,
        description: desc || null,
        digest_mode: digestMode,
        digest_topics: digestMode === "immediate" ? [] : digestTopics,
      });
      setIssued({ secret: res.secret });
    } catch (err) {
      toast({
        title: "Failed to create webhook",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    }
  };

  const onRotate = async (id: string) => {
    try {
      const res = await rotate.mutateAsync(id);
      await navigator.clipboard.writeText(res.secret).catch(() => {});
      toast({ title: "New secret copied to clipboard", description: "The old secret is invalidated." });
    } catch (err) {
      toast({ title: "Rotate failed", description: err instanceof Error ? err.message : String(err), variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Webhooks</h2>
          <p className="text-sm text-muted-foreground">
            Deliver signed events to your systems. All payloads are HMAC-SHA256 signed with your endpoint secret.
          </p>
        </div>
        <Dialog
          open={open}
          onOpenChange={(v) => {
            setOpen(v);
            if (!v) {
              setUrl("");
              setDesc("");
              setSelected([]);
              setDigestMode("immediate");
              setDigestTopics([]);
              setIssued(null);
            }
          }}
        >
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" /> New endpoint
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{issued ? "Copy your signing secret" : "Create webhook endpoint"}</DialogTitle>
            </DialogHeader>
            {!issued ? (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="url">Endpoint URL</Label>
                  <Input
                    id="url"
                    placeholder="https://your-app.example.com/webhooks/doctools"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="desc">Description (optional)</Label>
                  <Textarea id="desc" rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} />
                </div>
                <div className="space-y-3">
                  <Label>Events</Label>
                  {EVENT_CATALOG.map((g) => (
                    <div key={g.group} className="rounded-md border border-border p-3">
                      <div className="mb-2 text-xs font-medium uppercase text-muted-foreground">{g.group}</div>
                      <div className="grid grid-cols-2 gap-2">
                        {g.events.map((e) => (
                          <label key={e} className="flex items-center gap-2 text-sm">
                            <Checkbox checked={selected.includes(e)} onCheckedChange={() => toggle(e)} />
                            <code className="text-xs">{e}</code>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="space-y-3 rounded-md border border-border p-3">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <Label>Delivery mode</Label>
                      <p className="text-xs text-muted-foreground">
                        Batch high-volume events into a single digest payload.
                      </p>
                    </div>
                    <Select value={digestMode} onValueChange={(v) => setDigestMode(v as typeof digestMode)}>
                      <SelectTrigger className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="immediate">Immediate</SelectItem>
                        <SelectItem value="hourly">Hourly digest</SelectItem>
                        <SelectItem value="daily">Daily digest</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {digestMode !== "immediate" && (
                    <div>
                      <Label className="text-xs">Digest these events (others still fire immediately)</Label>
                      <div className="mt-2 grid grid-cols-2 gap-1 rounded border border-border p-2">
                        {selected.length === 0 && (
                          <span className="text-xs text-muted-foreground">Pick events above first.</span>
                        )}
                        {selected.map((e) => (
                          <label key={e} className="flex items-center gap-2 text-xs">
                            <Checkbox
                              checked={digestTopics.includes(e)}
                              onCheckedChange={() =>
                                setDigestTopics((prev) =>
                                  prev.includes(e) ? prev.filter((x) => x !== e) : [...prev, e],
                                )
                              }
                            />
                            <code>{e}</code>
                          </label>
                        ))}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Leave empty to digest every subscribed event.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">Copy the signing secret now. It is shown only once.</p>
                <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 p-2">
                  <code className="flex-1 truncate font-mono text-xs">{issued.secret}</code>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      navigator.clipboard.writeText(issued.secret);
                      toast({ title: "Secret copied" });
                    }}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Payloads arrive at your endpoint with header <code>x-signature: sha256=&lt;hex&gt;</code>.
                </p>
              </div>
            )}
            <DialogFooter>
              {!issued ? (
                <>
                  <Button variant="ghost" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    onClick={submit}
                    disabled={!/^https:\/\//i.test(url) || selected.length === 0 || create.isPending}
                  >
                    Create
                  </Button>
                </>
              ) : (
                <Button onClick={() => setOpen(false)}>Done</Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="endpoints">
        <TabsList>
          <TabsTrigger value="endpoints">Endpoints</TabsTrigger>
          <TabsTrigger value="deliveries">Deliveries</TabsTrigger>
        </TabsList>
        <TabsContent value="endpoints" className="mt-4">
          <div className="rounded-md border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>URL</TableHead>
                  <TableHead>Events</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[220px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      Loading...
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && (!webhooks || webhooks.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      No webhooks yet.
                    </TableCell>
                  </TableRow>
                )}
                {webhooks?.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell className="max-w-xs truncate font-mono text-xs">{w.url}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {w.events.length} events
                      {w.digest_mode !== "immediate" && (
                        <Badge variant="secondary" className="ml-2">
                          {w.digest_mode}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {w.is_active ? <Badge>Active</Badge> : <Badge variant="outline">Disabled</Badge>}
                    </TableCell>
                    <TableCell className="flex gap-1">
                      <Button size="sm" variant="ghost" title="Send test" onClick={() => test.mutate(w.id)}>
                        <Send className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" title="Rotate secret" onClick={() => onRotate(w.id)}>
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        title={w.is_active ? "Disable" : "Enable"}
                        onClick={() => update.mutate({ id: w.id, is_active: !w.is_active })}
                      >
                        <Power className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" title="Delete" onClick={() => del.mutate(w.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
        <TabsContent value="deliveries" className="mt-4">
          <div className="rounded-md border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Event</TableHead>
                  <TableHead>HTTP</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Attempts</TableHead>
                  <TableHead>Error</TableHead>
                  <TableHead className="w-[80px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(!deliveries || deliveries.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground">
                      No deliveries yet.
                    </TableCell>
                  </TableRow>
                )}
                {deliveries?.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(d.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{d.event}</TableCell>
                    <TableCell className="text-xs">{d.response_status ?? "-"}</TableCell>
                    <TableCell>{deliveryBadge(d)}</TableCell>
                    <TableCell className="text-xs">{d.attempts}</TableCell>
                    <TableCell className="max-w-sm truncate text-xs text-muted-foreground">
                      {d.last_error ?? ""}
                    </TableCell>
                    <TableCell>
                      {(d.status === "failed" || d.status === "dead_letter") && (
                        <Button size="sm" variant="ghost" title="Replay" onClick={() => replay.mutate(d.id)}>
                          <RotateCw className="h-4 w-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
