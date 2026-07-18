// Wave E | Admin: tenant-scoped AI budgets + rate limits.
//
// Each row caps a tenant's AI usage: daily credit ceiling, requests per minute,
// and requests per hour. Leave tool_slug empty to apply the budget to every
// AI tool for that tenant.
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

interface Budget {
  id: string;
  tenant_id: string;
  tool_slug: string | null;
  daily_credit_limit: number;
  requests_per_minute: number;
  requests_per_hour: number;
  is_active: boolean;
  notes: string | null;
}

interface UsageRow {
  tenant_id: string;
  tool_slug: string;
  usage_date: string;
  credits_used: number;
  requests_count: number;
}

type Draft = Partial<Budget>;

export default function AdminAiBudgets() {
  const qc = useQueryClient();

  const { data: budgets = [], isLoading } = useQuery({
    queryKey: ["ai_tenant_budgets"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_tenant_budgets")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Budget[];
    },
  });

  const { data: usage = [] } = useQuery({
    queryKey: ["ai_budget_usage_today"],
    queryFn: async () => {
      const today = new Date().toISOString().slice(0, 10);
      const { data, error } = await supabase
        .from("ai_budget_usage")
        .select("*")
        .eq("usage_date", today)
        .order("credits_used", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as UsageRow[];
    },
  });

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);

  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const row = {
        tenant_id: (d.tenant_id ?? "").trim(),
        tool_slug: d.tool_slug?.trim() || null,
        daily_credit_limit: Number(d.daily_credit_limit ?? 1000),
        requests_per_minute: Number(d.requests_per_minute ?? 60),
        requests_per_hour: Number(d.requests_per_hour ?? 1000),
        is_active: d.is_active ?? true,
        notes: d.notes?.trim() || null,
      };
      if (!row.tenant_id) throw new Error("tenant_id is required");
      if (d.id) {
        const { error } = await supabase.from("ai_tenant_budgets").update(row).eq("id", d.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("ai_tenant_budgets").insert(row);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai_tenant_budgets"] });
      toast.success("Budget saved");
      setOpen(false);
      setDraft(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ai_tenant_budgets").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai_tenant_budgets"] });
      toast.success("Budget deleted");
    },
  });

  return (
    <div className="container mx-auto p-6 space-y-6">
      <SEOHead title="AI Budgets | Admin" description="Tenant AI budgets and rate limits" />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">AI Budgets</h1>
          <p className="text-sm text-muted-foreground">
            Cap per-tenant AI usage. Blank tool slug applies to every tool for that tenant.
          </p>
        </div>
        <Button onClick={() => { setDraft({ is_active: true, daily_credit_limit: 1000, requests_per_minute: 60, requests_per_hour: 1000 }); setOpen(true); }}>
          New budget
        </Button>
      </div>

      <div className="grid gap-3">
        {isLoading && <Card className="p-4 text-sm text-muted-foreground">Loading...</Card>}
        {!isLoading && budgets.length === 0 && (
          <Card className="p-4 text-sm text-muted-foreground">No budgets configured. All tenants use system defaults.</Card>
        )}
        {budgets.map((b) => (
          <Card key={b.id} className="p-4 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <code className="text-xs">{b.tenant_id}</code>
                <Badge variant="outline">{b.tool_slug ?? "all tools"}</Badge>
                {!b.is_active && <Badge variant="secondary">disabled</Badge>}
              </div>
              <div className="text-sm text-muted-foreground">
                {b.daily_credit_limit.toLocaleString()} credits/day | {b.requests_per_minute} rpm | {b.requests_per_hour} rph
              </div>
              {b.notes && <div className="text-xs text-muted-foreground">{b.notes}</div>}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => { setDraft(b); setOpen(true); }}>Edit</Button>
              <Button variant="destructive" size="sm" onClick={() => remove.mutate(b.id)}>Delete</Button>
            </div>
          </Card>
        ))}
      </div>

      {usage.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-2">Today's usage</h2>
          <Card className="p-4">
            <table className="w-full text-sm">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="text-left font-medium py-1">Tenant</th>
                  <th className="text-left font-medium py-1">Tool</th>
                  <th className="text-right font-medium py-1">Credits</th>
                  <th className="text-right font-medium py-1">Requests</th>
                </tr>
              </thead>
              <tbody>
                {usage.map((u) => (
                  <tr key={`${u.tenant_id}-${u.tool_slug}`} className="border-t">
                    <td className="py-1"><code className="text-xs">{u.tenant_id}</code></td>
                    <td className="py-1">{u.tool_slug}</td>
                    <td className="py-1 text-right">{u.credits_used}</td>
                    <td className="py-1 text-right">{u.requests_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setDraft(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{draft?.id ? "Edit budget" : "New budget"}</DialogTitle></DialogHeader>
          {draft && (
            <div className="space-y-3">
              <div>
                <Label>Tenant / workspace ID</Label>
                <Input value={draft.tenant_id ?? ""} onChange={(e) => setDraft({ ...draft, tenant_id: e.target.value })} placeholder="uuid" />
              </div>
              <div>
                <Label>Tool slug (blank = all)</Label>
                <Input value={draft.tool_slug ?? ""} onChange={(e) => setDraft({ ...draft, tool_slug: e.target.value })} placeholder="ai-summarize" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label>Daily credits</Label>
                  <Input type="number" value={draft.daily_credit_limit ?? 1000} onChange={(e) => setDraft({ ...draft, daily_credit_limit: Number(e.target.value) })} />
                </div>
                <div>
                  <Label>Req/min</Label>
                  <Input type="number" value={draft.requests_per_minute ?? 60} onChange={(e) => setDraft({ ...draft, requests_per_minute: Number(e.target.value) })} />
                </div>
                <div>
                  <Label>Req/hour</Label>
                  <Input type="number" value={draft.requests_per_hour ?? 1000} onChange={(e) => setDraft({ ...draft, requests_per_hour: Number(e.target.value) })} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={draft.is_active ?? true} onCheckedChange={(v) => setDraft({ ...draft, is_active: v })} />
                <Label>Active</Label>
              </div>
              <div>
                <Label>Notes</Label>
                <Textarea value={draft.notes ?? ""} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => { setOpen(false); setDraft(null); }}>Cancel</Button>
                <Button onClick={() => save.mutate(draft)} disabled={save.isPending}>Save</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
