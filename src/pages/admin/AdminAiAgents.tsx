// Wave H | Admin: agent definitions (system prompt, tools, model, max steps).
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";

interface Agent {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  system_prompt: string;
  model: string;
  temperature: number;
  max_steps: number;
  allowed_tools: string[];
  is_active: boolean;
  tenant_id: string | null;
  created_at: string;
}

const TOOL_CATALOG = [
  { slug: "knowledge_search", label: "Knowledge search" },
  { slug: "http_fetch", label: "HTTP fetch" },
  { slug: "list_recent_executions", label: "Recent executions" },
];

const emptyForm = {
  slug: "",
  name: "",
  description: "",
  system_prompt: "You are a helpful assistant.",
  model: "google/gemini-2.5-flash",
  temperature: 0.2,
  max_steps: 10,
  allowed_tools: [] as string[],
  is_active: true,
};

export default function AdminAiAgents() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Agent | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const { data: agents = [], isLoading } = useQuery({
    queryKey: ["ai-agents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_agents")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Agent[];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        slug: form.slug.trim(),
        name: form.name.trim(),
        description: form.description || null,
        system_prompt: form.system_prompt,
        model: form.model,
        temperature: form.temperature,
        max_steps: form.max_steps,
        allowed_tools: form.allowed_tools,
        is_active: form.is_active,
      };
      if (editing) {
        const { error } = await supabase.from("ai_agents").update(payload).eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("ai_agents").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editing ? "Agent updated" : "Agent created");
      qc.invalidateQueries({ queryKey: ["ai-agents"] });
      setOpen(false); setEditing(null); setForm(emptyForm);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ai_agents").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Agent deleted");
      qc.invalidateQueries({ queryKey: ["ai-agents"] });
    },
  });

  function startEdit(a: Agent) {
    setEditing(a);
    setForm({
      slug: a.slug, name: a.name, description: a.description ?? "",
      system_prompt: a.system_prompt, model: a.model, temperature: Number(a.temperature),
      max_steps: a.max_steps, allowed_tools: a.allowed_tools ?? [], is_active: a.is_active,
    });
    setOpen(true);
  }

  function startCreate() {
    setEditing(null); setForm(emptyForm); setOpen(true);
  }

  function toggleTool(slug: string) {
    setForm((f) => ({
      ...f,
      allowed_tools: f.allowed_tools.includes(slug)
        ? f.allowed_tools.filter((t) => t !== slug)
        : [...f.allowed_tools, slug],
    }));
  }

  return (
    <div className="container max-w-6xl py-8 space-y-6">
      <SEOHead title="AI Agents | Admin" description="Manage AI agent definitions." />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">AI Agents</h1>
          <p className="text-muted-foreground">
            Define tool-using agents. Runtime enforces allowed tools and max steps.
          </p>
        </div>
        <Button onClick={startCreate}>New agent</Button>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Loading...</p>
      ) : agents.length === 0 ? (
        <Card className="p-8 text-center text-muted-foreground">No agents yet.</Card>
      ) : (
        <div className="grid gap-3">
          {agents.map((a) => (
            <Card key={a.id} className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold">{a.name}</h3>
                    <Badge variant="outline">{a.slug}</Badge>
                    <Badge variant={a.is_active ? "default" : "secondary"}>
                      {a.is_active ? "active" : "inactive"}
                    </Badge>
                    <Badge variant="outline">{a.model}</Badge>
                    <Badge variant="outline">max {a.max_steps} steps</Badge>
                  </div>
                  {a.description && (
                    <p className="text-sm text-muted-foreground mt-1">{a.description}</p>
                  )}
                  <div className="flex gap-1 mt-2 flex-wrap">
                    {(a.allowed_tools ?? []).map((t) => (
                      <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button size="sm" variant="outline" onClick={() => startEdit(a)}>Edit</Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      if (confirm(`Delete agent "${a.name}"?`)) remove.mutate(a.id);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit agent" : "New agent"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Slug</Label>
                <Input
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  disabled={!!editing}
                  placeholder="general-assistant"
                />
              </div>
              <div>
                <Label>Name</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <Label>System prompt</Label>
              <Textarea
                rows={6}
                value={form.system_prompt}
                onChange={(e) => setForm({ ...form, system_prompt: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Model</Label>
                <Input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
              </div>
              <div>
                <Label>Temperature</Label>
                <Input
                  type="number"
                  step="0.1"
                  min={0}
                  max={2}
                  value={form.temperature}
                  onChange={(e) => setForm({ ...form, temperature: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label>Max steps</Label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={form.max_steps}
                  onChange={(e) => setForm({ ...form, max_steps: Number(e.target.value) })}
                />
              </div>
            </div>
            <div>
              <Label>Allowed tools</Label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {TOOL_CATALOG.map((t) => (
                  <label
                    key={t.slug}
                    className="flex items-center gap-2 border rounded p-2 cursor-pointer hover:bg-accent"
                  >
                    <input
                      type="checkbox"
                      checked={form.allowed_tools.includes(t.slug)}
                      onChange={() => toggleTool(t.slug)}
                    />
                    <span className="text-sm">
                      <span className="font-medium">{t.label}</span>{" "}
                      <span className="text-muted-foreground">({t.slug})</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={form.is_active}
                onCheckedChange={(v) => setForm({ ...form, is_active: v })}
              />
              <Label>Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={save.isPending || !form.slug || !form.name} onClick={() => save.mutate()}>
              {save.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
