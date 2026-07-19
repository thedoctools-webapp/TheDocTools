// Wave R | /admin/ai/memory - Agent long-term memory editor.
// Admin CRUD over `ai_agent_memory` rows created by the memory_remember tool.
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

type Row = {
  id: string;
  agent_id: string;
  user_id: string;
  memory_key: string;
  memory_value: string;
  importance: number;
  last_accessed_at: string;
  updated_at: string;
};

type Agent = { id: string; name: string };

export default function AdminAiMemory() {
  const [rows, setRows] = useState<Row[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [agentFilter, setAgentFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState({ memory_key: "", memory_value: "", importance: 1 });

  const load = async () => {
    setLoading(true);
    let query = supabase
      .from("ai_agent_memory")
      .select("id, agent_id, user_id, memory_key, memory_value, importance, last_accessed_at, updated_at")
      .order("updated_at", { ascending: false })
      .limit(500);
    if (agentFilter !== "all") query = query.eq("agent_id", agentFilter);
    const { data, error } = await query;
    if (error) toast.error(error.message);
    setRows((data as Row[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    supabase.from("ai_agents").select("id, name").order("name").then(({ data }) => {
      setAgents((data as Agent[]) ?? []);
    });
  }, []);

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [agentFilter]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter(
      (r) => r.memory_key.toLowerCase().includes(needle) || r.memory_value.toLowerCase().includes(needle),
    );
  }, [rows, q]);

  const agentName = (id: string) => agents.find((a) => a.id === id)?.name ?? id.slice(0, 8);

  const openEdit = (r: Row) => {
    setEditing(r);
    setForm({ memory_key: r.memory_key, memory_value: r.memory_value, importance: r.importance });
  };

  const saveEdit = async () => {
    if (!editing) return;
    const { error } = await supabase
      .from("ai_agent_memory")
      .update({
        memory_key: form.memory_key,
        memory_value: form.memory_value,
        importance: form.importance,
      })
      .eq("id", editing.id);
    if (error) return toast.error(error.message);
    toast.success("Memory updated");
    setEditing(null);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this memory permanently?")) return;
    const { error } = await supabase.from("ai_agent_memory").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Memory deleted");
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <div className="container mx-auto py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Agent Memory</h1>
        <p className="text-muted-foreground">
          Long-term facts remembered by agents via the memory_remember tool. Edit or purge stale entries.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <div className="w-64">
            <Select value={agentFilter} onValueChange={setAgentFilter}>
              <SelectTrigger><SelectValue placeholder="Agent" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All agents</SelectItem>
                {agents.map((a) => (
                  <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Input
            className="w-72"
            placeholder="Search key or value"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <Button variant="outline" onClick={load}>Refresh</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Memories ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground">Loading...</p>
          ) : filtered.length === 0 ? (
            <p className="text-muted-foreground">No memories match the current filters.</p>
          ) : (
            <div className="space-y-3">
              {filtered.map((r) => (
                <div key={r.id} className="border rounded-lg p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline">{agentName(r.agent_id)}</Badge>
                        <span className="font-mono text-sm font-semibold truncate">{r.memory_key}</span>
                        <Badge variant="secondary">importance {r.importance}</Badge>
                      </div>
                      <p className="text-sm mt-2 whitespace-pre-wrap break-words">{r.memory_value}</p>
                      <p className="text-xs text-muted-foreground mt-2">
                        User {r.user_id.slice(0, 8)} | updated {new Date(r.updated_at).toLocaleString()} | last accessed {new Date(r.last_accessed_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <Button size="sm" variant="outline" onClick={() => openEdit(r)}>Edit</Button>
                      <Button size="sm" variant="destructive" onClick={() => remove(r.id)}>Delete</Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit memory</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium">Key</label>
              <Input value={form.memory_key} onChange={(e) => setForm({ ...form, memory_key: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Value</label>
              <Textarea
                rows={5}
                value={form.memory_value}
                onChange={(e) => setForm({ ...form, memory_value: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Importance (1-10)</label>
              <Input
                type="number"
                min={1}
                max={10}
                value={form.importance}
                onChange={(e) => setForm({ ...form, importance: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={saveEdit}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
