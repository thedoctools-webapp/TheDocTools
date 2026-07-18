// Wave F | Admin: prompt A/B experiments.
//
// Route active users into two versions of the same ai_prompts slug and
// deterministically bucket them. Tenant-scoped experiments override global.
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";

interface Experiment {
  id: string;
  name: string;
  prompt_slug: string;
  tenant_id: string | null;
  variant_a_version: number;
  variant_b_version: number;
  split_percent: number;
  is_active: boolean;
  notes: string | null;
  created_at: string;
}

export default function AdminAiExperiments() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Experiment | null>(null);
  const [open, setOpen] = useState(false);

  const { data: experiments = [], isLoading } = useQuery({
    queryKey: ["ai-experiments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_prompt_experiments")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Experiment[];
    },
  });

  const save = useMutation({
    mutationFn: async (row: Partial<Experiment>) => {
      const payload = {
        name: row.name,
        prompt_slug: row.prompt_slug,
        tenant_id: row.tenant_id || null,
        variant_a_version: row.variant_a_version,
        variant_b_version: row.variant_b_version,
        split_percent: row.split_percent,
        is_active: row.is_active ?? false,
        notes: row.notes || null,
      };
      const q = row.id
        ? supabase.from("ai_prompt_experiments").update(payload).eq("id", row.id)
        : supabase.from("ai_prompt_experiments").insert(payload);
      const { error } = await q;
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai-experiments"] });
      setOpen(false);
      setEditing(null);
      toast.success("Experiment saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ai_prompt_experiments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai-experiments"] });
      toast.success("Experiment deleted");
    },
  });

  const newRow = (): Experiment => ({
    id: "",
    name: "",
    prompt_slug: "",
    tenant_id: null,
    variant_a_version: 1,
    variant_b_version: 2,
    split_percent: 50,
    is_active: false,
    notes: null,
    created_at: "",
  });

  return (
    <div className="container mx-auto py-8 space-y-6">
      <SEOHead title="AI Prompt Experiments | Admin" description="A/B test prompt versions." />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Prompt Experiments</h1>
          <p className="text-muted-foreground">A/B test two versions of the same prompt slug.</p>
        </div>
        <Button onClick={() => { setEditing(newRow()); setOpen(true); }}>New experiment</Button>
      </div>

      {isLoading && <p>Loading...</p>}
      <div className="grid gap-4">
        {experiments.map((e) => (
          <Card key={e.id} className="p-4 space-y-2">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold">{e.name}</h3>
                  <Badge variant={e.is_active ? "default" : "secondary"}>
                    {e.is_active ? "Active" : "Paused"}
                  </Badge>
                  {e.tenant_id ? <Badge variant="outline">Tenant</Badge> : <Badge variant="outline">Global</Badge>}
                </div>
                <div className="text-sm text-muted-foreground">
                  <code>{e.prompt_slug}</code> | A=v{e.variant_a_version} ({100 - e.split_percent}%) |
                  B=v{e.variant_b_version} ({e.split_percent}%)
                </div>
                {e.notes && <p className="text-sm">{e.notes}</p>}
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => { setEditing(e); setOpen(true); }}>Edit</Button>
                <Button size="sm" variant="destructive" onClick={() => remove.mutate(e.id)}>Delete</Button>
              </div>
            </div>
          </Card>
        ))}
        {experiments.length === 0 && !isLoading && (
          <p className="text-muted-foreground">No experiments yet.</p>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit experiment" : "New experiment"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div>
                <Label>Name</Label>
                <Input value={editing.name} onChange={(ev) => setEditing({ ...editing, name: ev.target.value })} />
              </div>
              <div>
                <Label>Prompt slug</Label>
                <Input
                  value={editing.prompt_slug}
                  onChange={(ev) => setEditing({ ...editing, prompt_slug: ev.target.value })}
                  placeholder="ai-summarize"
                />
              </div>
              <div>
                <Label>Tenant ID (leave blank for global)</Label>
                <Input
                  value={editing.tenant_id ?? ""}
                  onChange={(ev) => setEditing({ ...editing, tenant_id: ev.target.value || null })}
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label>Variant A version</Label>
                  <Input
                    type="number"
                    value={editing.variant_a_version}
                    onChange={(ev) => setEditing({ ...editing, variant_a_version: Number(ev.target.value) })}
                  />
                </div>
                <div>
                  <Label>Variant B version</Label>
                  <Input
                    type="number"
                    value={editing.variant_b_version}
                    onChange={(ev) => setEditing({ ...editing, variant_b_version: Number(ev.target.value) })}
                  />
                </div>
                <div>
                  <Label>Split % to B</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={editing.split_percent}
                    onChange={(ev) => setEditing({ ...editing, split_percent: Number(ev.target.value) })}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={editing.is_active}
                  onCheckedChange={(v) => setEditing({ ...editing, is_active: v })}
                />
                <Label>Active</Label>
              </div>
              <div>
                <Label>Notes</Label>
                <Input
                  value={editing.notes ?? ""}
                  onChange={(ev) => setEditing({ ...editing, notes: ev.target.value })}
                />
              </div>
              <Button onClick={() => save.mutate(editing)} disabled={save.isPending}>
                {save.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
