// Wave L | Admin: cron-triggered agent schedules.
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
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import SEOHead from "@/components/SEOHead";

interface Schedule {
  id: string;
  agent_slug: string;
  name: string;
  cron_expression: string;
  input_template: string;
  tenant_id: string | null;
  is_active: boolean;
  next_run_at: string;
  last_run_at: string | null;
  last_status: string | null;
  created_at: string;
}

const empty = {
  agent_slug: "",
  name: "",
  cron_expression: "@every 1h",
  input_template: "",
  is_active: true,
};

export default function AdminAiSchedules() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...empty });

  const { data = [], isLoading } = useQuery({
    queryKey: ["ai-agent-schedules"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_agent_schedules")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Schedule[];
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      if (!form.agent_slug || !form.name || !form.cron_expression || !form.input_template) {
        throw new Error("All fields required");
      }
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase.from("ai_agent_schedules").insert({
        agent_slug: form.agent_slug,
        name: form.name,
        cron_expression: form.cron_expression,
        input_template: form.input_template,
        is_active: form.is_active,
        created_by: u.user?.id ?? null,
        next_run_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Schedule created");
      setOpen(false);
      setForm({ ...empty });
      qc.invalidateQueries({ queryKey: ["ai-agent-schedules"] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Failed"),
  });

  const toggle = useMutation({
    mutationFn: async (v: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from("ai_agent_schedules")
        .update({ is_active: v.is_active }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ai-agent-schedules"] }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ai_agent_schedules").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Deleted");
      qc.invalidateQueries({ queryKey: ["ai-agent-schedules"] });
    },
  });

  return (
    <div className="mx-auto max-w-6xl p-6 space-y-6">
      <SEOHead title="AI Agent Schedules" description="Cron-triggered agent runs." />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">AI Agent Schedules</h1>
          <p className="text-muted-foreground">Trigger agent runs on a cron. Interval format: <code>@every 5m</code>, <code>@every 2h</code>, <code>@every 1d</code>.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button>New schedule</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New schedule</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Agent slug</Label><Input value={form.agent_slug} onChange={(e) => setForm({ ...form, agent_slug: e.target.value })} placeholder="research-assistant" /></div>
              <div><Label>Name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label>Interval</Label><Input value={form.cron_expression} onChange={(e) => setForm({ ...form, cron_expression: e.target.value })} placeholder="@every 1h" /></div>
              <div><Label>Input template</Label><Textarea rows={4} value={form.input_template} onChange={(e) => setForm({ ...form, input_template: e.target.value })} /></div>
              <div className="flex items-center gap-2"><Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} /><Label>Active</Label></div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={() => save.mutate()} disabled={save.isPending}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading|</p>
      ) : data.length === 0 ? (
        <Card className="p-6 text-sm text-muted-foreground">No schedules yet.</Card>
      ) : (
        <div className="space-y-3">
          {data.map((s) => (
            <Card key={s.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{s.name}</span>
                    <Badge variant="outline">{s.agent_slug}</Badge>
                    <Badge>{s.cron_expression}</Badge>
                    {s.last_status && <Badge variant="secondary">{s.last_status}</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Next: {new Date(s.next_run_at).toLocaleString()}
                    {s.last_run_at && <> | Last: {new Date(s.last_run_at).toLocaleString()}</>}
                  </p>
                  <pre className="rounded bg-muted p-2 text-xs max-h-24 overflow-auto">{s.input_template}</pre>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={s.is_active} onCheckedChange={(v) => toggle.mutate({ id: s.id, is_active: v })} />
                  <Button size="sm" variant="destructive" onClick={() => remove.mutate(s.id)}>Delete</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
