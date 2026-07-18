// Wave D | Admin: AI model routing + fallback chains.
//
// Configure which model handles which tool, per tenant, with an ordered
// fallback chain the gateway walks on transient failures (429 / 5xx).
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";

interface RoutingPolicy {
  id: string;
  tenant_id: string | null;
  tool_slug: string | null;
  primary_model: string;
  fallback_models: string[];
  priority: number;
  is_active: boolean;
  notes: string | null;
}

type Draft = Partial<RoutingPolicy> & { fallback_csv?: string };

export default function AdminAiRouting() {
  const qc = useQueryClient();
  const { data: policies = [], isLoading } = useQuery({
    queryKey: ["ai_routing_policies"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_routing_policies")
        .select("*")
        .order("priority", { ascending: true });
      if (error) throw error;
      return (data ?? []) as RoutingPolicy[];
    },
  });

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);

  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const fallback = (d.fallback_csv ?? "")
        .split(",").map((s) => s.trim()).filter(Boolean);
      const row = {
        tenant_id: d.tenant_id?.trim() || null,
        tool_slug: d.tool_slug?.trim() || null,
        primary_model: d.primary_model?.trim() || "",
        fallback_models: fallback,
        priority: Number(d.priority ?? 100),
        is_active: d.is_active ?? true,
        notes: d.notes?.trim() || null,
      };
      if (!row.primary_model) throw new Error("primary_model is required");
      const { error } = d.id
        ? await supabase.from("ai_routing_policies").update(row).eq("id", d.id)
        : await supabase.from("ai_routing_policies").insert(row);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Routing policy saved");
      qc.invalidateQueries({ queryKey: ["ai_routing_policies"] });
      setOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ai_routing_policies").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Policy deleted");
      qc.invalidateQueries({ queryKey: ["ai_routing_policies"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const edit = (p?: RoutingPolicy) => {
    setDraft(
      p
        ? { ...p, fallback_csv: (p.fallback_models ?? []).join(", ") }
        : {
            tenant_id: null,
            tool_slug: null,
            primary_model: "google/gemini-2.5-flash",
            fallback_csv: "google/gemini-2.5-flash-lite, openai/gpt-5-mini",
            priority: 100,
            is_active: true,
          },
    );
    setOpen(true);
  };

  return (
    <div className="container max-w-6xl py-8">
      <SEOHead title="AI Routing | Admin" description="Model routing and fallback chains" />
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">AI Routing</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Choose the model chain per tenant and tool. The gateway walks the chain on transient errors.
          </p>
        </div>
        <Button onClick={() => edit()}>New policy</Button>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : policies.length === 0 ? (
        <Card className="p-6 text-muted-foreground">No routing policies yet. The gateway falls back to the built-in default.</Card>
      ) : (
        <div className="space-y-3">
          {policies.map((p) => (
            <Card key={p.id} className="p-4 flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <Badge variant={p.tenant_id ? "default" : "secondary"}>
                    {p.tenant_id ? `tenant: ${p.tenant_id.slice(0, 8)}…` : "global"}
                  </Badge>
                  <Badge variant={p.tool_slug ? "default" : "secondary"}>
                    {p.tool_slug ? `tool: ${p.tool_slug}` : "any tool"}
                  </Badge>
                  <Badge variant="outline">priority {p.priority}</Badge>
                  {!p.is_active && <Badge variant="destructive">disabled</Badge>}
                </div>
                <div className="text-sm">
                  <span className="font-mono">{p.primary_model}</span>
                  {p.fallback_models.length > 0 && (
                    <span className="text-muted-foreground">
                      {" → "}
                      {p.fallback_models.map((m, i) => (
                        <span key={i} className="font-mono">
                          {m}{i < p.fallback_models.length - 1 ? " → " : ""}
                        </span>
                      ))}
                    </span>
                  )}
                </div>
                {p.notes && <p className="text-xs text-muted-foreground mt-2">{p.notes}</p>}
              </div>
              <div className="flex gap-2 shrink-0">
                <Button variant="outline" size="sm" onClick={() => edit(p)}>Edit</Button>
                <Button variant="destructive" size="sm" onClick={() => remove.mutate(p.id)}>Delete</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Edit" : "New"} routing policy</DialogTitle>
          </DialogHeader>
          {draft && (
            <div className="space-y-3">
              <div>
                <Label>Tenant ID (blank = global)</Label>
                <Input
                  value={draft.tenant_id ?? ""}
                  onChange={(e) => setDraft({ ...draft, tenant_id: e.target.value || null })}
                  placeholder="uuid or empty"
                />
              </div>
              <div>
                <Label>Tool slug (blank = any)</Label>
                <Input
                  value={draft.tool_slug ?? ""}
                  onChange={(e) => setDraft({ ...draft, tool_slug: e.target.value || null })}
                  placeholder="ai-summarize"
                />
              </div>
              <div>
                <Label>Primary model</Label>
                <Input
                  value={draft.primary_model ?? ""}
                  onChange={(e) => setDraft({ ...draft, primary_model: e.target.value })}
                  placeholder="google/gemini-2.5-flash"
                />
              </div>
              <div>
                <Label>Fallback chain (comma-separated)</Label>
                <Textarea
                  rows={2}
                  value={draft.fallback_csv ?? ""}
                  onChange={(e) => setDraft({ ...draft, fallback_csv: e.target.value })}
                  placeholder="google/gemini-2.5-flash-lite, openai/gpt-5-mini"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Priority (lower wins)</Label>
                  <Input
                    type="number"
                    value={draft.priority ?? 100}
                    onChange={(e) => setDraft({ ...draft, priority: Number(e.target.value) })}
                  />
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <Switch
                    checked={draft.is_active ?? true}
                    onCheckedChange={(v) => setDraft({ ...draft, is_active: v })}
                  />
                  <Label>Active</Label>
                </div>
              </div>
              <div>
                <Label>Notes</Label>
                <Textarea
                  rows={2}
                  value={draft.notes ?? ""}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={() => save.mutate(draft)} disabled={save.isPending}>
                  {save.isPending ? "Saving…" : "Save"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
