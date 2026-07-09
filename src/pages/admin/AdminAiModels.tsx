// Admin: AI Models switcher (P23).
import { useState } from "react";
import { useAiModels, useSaveAiModel, useDeleteAiModel, type AiModel } from "@/hooks/useAiAdmin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import SEOHead from "@/components/SEOHead";

const EMPTY: Partial<AiModel> = {
  slug: "",
  provider: "google",
  model_id: "",
  label: "",
  description: "",
  is_active: true,
  is_default: false,
  input_cost_per_1k: 0,
  output_cost_per_1k: 0,
  context_window: 128000,
};

export default function AdminAiModels() {
  const { data: models = [], isLoading } = useAiModels();
  const save = useSaveAiModel();
  const del = useDeleteAiModel();
  const [editing, setEditing] = useState<Partial<AiModel> | null>(null);
  const [open, setOpen] = useState(false);

  const openNew = () => { setEditing({ ...EMPTY }); setOpen(true); };
  const openEdit = (m: AiModel) => { setEditing(m); setOpen(true); };

  const submit = async () => {
    if (!editing) return;
    await save.mutateAsync(editing);
    setOpen(false);
  };

  return (
    <div className="container max-w-6xl py-8">
      <SEOHead title="AI Models | Admin" description="Manage available AI models" />
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold">AI Models</h1>
        <Button onClick={openNew}>Add model</Button>
      </div>

      {isLoading ? <p className="text-muted-foreground">Loading | </p> : (
        <div className="grid gap-3">
          {models.map((m) => (
            <Card key={m.id} className="p-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm">{m.provider}/{m.model_id}</span>
                  <span className="font-medium">{m.label}</span>
                  {m.is_default && <Badge>default</Badge>}
                  {!m.is_active && <Badge variant="outline">disabled</Badge>}
                </div>
                {m.description && <p className="text-sm text-muted-foreground mt-1">{m.description}</p>}
                <p className="text-xs text-muted-foreground mt-1">
                  ctx: {m.context_window ?? "?"} | in: ${m.input_cost_per_1k}/1k | out: ${m.output_cost_per_1k}/1k
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => openEdit(m)}>Edit</Button>
                <Button variant="destructive" size="sm" onClick={() => del.mutate(m.id)}>Delete</Button>
              </div>
            </Card>
          ))}
          {models.length === 0 && <p className="text-muted-foreground">No models yet.</p>}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing?.id ? "Edit model" : "Add model"}</DialogTitle></DialogHeader>
          {editing && (
            <div className="grid gap-3">
              <div><Label>Slug</Label><Input value={editing.slug ?? ""} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label>Provider</Label><Input value={editing.provider ?? ""} onChange={(e) => setEditing({ ...editing, provider: e.target.value })} /></div>
                <div><Label>Model ID</Label><Input value={editing.model_id ?? ""} onChange={(e) => setEditing({ ...editing, model_id: e.target.value })} /></div>
              </div>
              <div><Label>Label</Label><Input value={editing.label ?? ""} onChange={(e) => setEditing({ ...editing, label: e.target.value })} /></div>
              <div><Label>Description</Label><Textarea value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
              <div className="grid grid-cols-3 gap-2">
                <div><Label>Context</Label><Input type="number" value={editing.context_window ?? 0} onChange={(e) => setEditing({ ...editing, context_window: Number(e.target.value) })} /></div>
                <div><Label>In $/1k</Label><Input type="number" step="0.0001" value={editing.input_cost_per_1k ?? 0} onChange={(e) => setEditing({ ...editing, input_cost_per_1k: Number(e.target.value) })} /></div>
                <div><Label>Out $/1k</Label><Input type="number" step="0.0001" value={editing.output_cost_per_1k ?? 0} onChange={(e) => setEditing({ ...editing, output_cost_per_1k: Number(e.target.value) })} /></div>
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2"><Switch checked={!!editing.is_active} onCheckedChange={(v) => setEditing({ ...editing, is_active: v })} /> Active</label>
                <label className="flex items-center gap-2"><Switch checked={!!editing.is_default} onCheckedChange={(v) => setEditing({ ...editing, is_default: v })} /> Default</label>
              </div>
              <Button onClick={submit} disabled={save.isPending}>Save</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
