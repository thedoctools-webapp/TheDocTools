// Admin: AI Prompts versioning + tool binding (P23).
import { useMemo, useState } from "react";
import { useAiPrompts, useSaveAiPrompt, useDeleteAiPrompt, useClonePromptVersion, type AiPrompt } from "@/hooks/useAiAdmin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import SEOHead from "@/components/SEOHead";

function useTools() {
  return useQuery({
    queryKey: ["tools", "picker"],
    queryFn: async () => {
      const { data } = await supabase.from("tools").select("id, slug, name").order("name");
      return (data ?? []) as { id: string; slug: string; name: string }[];
    },
    staleTime: 60_000,
  });
}

export default function AdminAiPrompts() {
  const { data: prompts = [], isLoading } = useAiPrompts();
  const { data: tools = [] } = useTools();
  const save = useSaveAiPrompt();
  const del = useDeleteAiPrompt();
  const clone = useClonePromptVersion();
  const [editing, setEditing] = useState<Partial<AiPrompt> | null>(null);
  const [open, setOpen] = useState(false);

  const grouped = useMemo(() => {
    const bySlug = new Map<string, AiPrompt[]>();
    for (const p of prompts) {
      if (!bySlug.has(p.slug)) bySlug.set(p.slug, []);
      bySlug.get(p.slug)!.push(p);
    }
    return Array.from(bySlug.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [prompts]);

  const openNew = () => {
    setEditing({ slug: "", version: 1, user_template: "", system_prompt: "", is_active: true, tool_id: null, variables: [] });
    setOpen(true);
  };

  const submit = async () => {
    if (!editing) return;
    await save.mutateAsync(editing);
    setOpen(false);
  };

  return (
    <div className="container max-w-6xl py-8">
      <SEOHead title="AI Prompts | Admin" description="Manage prompt versions" />
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold">AI Prompts</h1>
        <Button onClick={openNew}>New prompt</Button>
      </div>

      {isLoading ? <p className="text-muted-foreground">Loading | </p> : (
        <div className="grid gap-4">
          {grouped.map(([slug, versions]) => (
            <Card key={slug} className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-mono text-lg">{slug}</h3>
                  {versions[0].tool_id && (
                    <p className="text-xs text-muted-foreground">
                      tool: {tools.find((t) => t.id === versions[0].tool_id)?.name ?? "?"}
                    </p>
                  )}
                </div>
                <Button size="sm" variant="outline" onClick={() => clone.mutate(versions[0])}>Clone as new version</Button>
              </div>
              <div className="space-y-2">
                {versions.map((v) => (
                  <div key={v.id} className="flex items-center justify-between border rounded p-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={v.is_active ? "default" : "outline"}>v{v.version}</Badge>
                      {v.is_active && <Badge variant="secondary">active</Badge>}
                      <span className="text-sm text-muted-foreground truncate max-w-md">{v.user_template.slice(0, 80)}</span>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => { setEditing(v); setOpen(true); }}>Edit</Button>
                      <Button size="sm" variant="destructive" onClick={() => del.mutate(v.id)}>Delete</Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
          {grouped.length === 0 && <p className="text-muted-foreground">No prompts yet.</p>}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{editing?.id ? `Edit v${editing.version}` : "New prompt"}</DialogTitle></DialogHeader>
          {editing && (
            <div className="grid gap-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2"><Label>Slug</Label><Input value={editing.slug ?? ""} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} /></div>
                <div><Label>Version</Label><Input type="number" value={editing.version ?? 1} onChange={(e) => setEditing({ ...editing, version: Number(e.target.value) })} /></div>
              </div>
              <div>
                <Label>Bind to tool</Label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={editing.tool_id ?? ""}
                  onChange={(e) => setEditing({ ...editing, tool_id: e.target.value || null })}
                >
                  <option value="">| unbound |</option>
                  {tools.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div><Label>System prompt</Label><Textarea rows={4} value={editing.system_prompt ?? ""} onChange={(e) => setEditing({ ...editing, system_prompt: e.target.value })} /></div>
              <div><Label>User template</Label><Textarea rows={6} value={editing.user_template ?? ""} onChange={(e) => setEditing({ ...editing, user_template: e.target.value })} /></div>
              <label className="flex items-center gap-2"><Switch checked={!!editing.is_active} onCheckedChange={(v) => setEditing({ ...editing, is_active: v })} /> Active</label>
              <Button onClick={submit} disabled={save.isPending}>Save</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
