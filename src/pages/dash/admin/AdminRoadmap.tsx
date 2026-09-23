// Delivery roadmap: phases, milestones, owners, dependencies and completion.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { usePermissions } from "@/hooks/usePermissions";
import { useToast } from "@/hooks/use-toast";
import { PageHeading, Panel, EmptyState } from "../dashUi";
import KpiCard from "@/components/app/KpiCard";
import { Flag, CheckCircle2, AlarmClock, Ban } from "lucide-react";

type Phase = {
  id: string;
  title: string;
  summary: string | null;
  owner: string | null;
  status: string;
  target_date: string | null;
  sort_order: number;
};

type Milestone = {
  id: string;
  phase_id: string;
  title: string;
  owner: string | null;
  status: string;
  completion: number;
  due_date: string | null;
  depends_on: string | null;
  sort_order: number;
};

const STATUSES = ["planned", "in_progress", "blocked", "done"] as const;

const statusLabel = (s: string) =>
  s === "in_progress" ? "In progress" : s.charAt(0).toUpperCase() + s.slice(1);

const statusVariant = (s: string): "default" | "secondary" | "destructive" | "outline" =>
  s === "done" ? "default" : s === "blocked" ? "destructive" : s === "in_progress" ? "secondary" : "outline";

const AdminRoadmap = () => {
  const { can } = usePermissions();
  const { toast } = useToast();
  const qc = useQueryClient();
  const editable = can("admin.access");
  const [newPhase, setNewPhase] = useState("");
  const [newMilestone, setNewMilestone] = useState<Record<string, string>>({});

  const { data, isLoading } = useQuery({
    queryKey: ["dash-roadmap"],
    queryFn: async () => {
      const [{ data: phases, error: pErr }, { data: milestones, error: mErr }] = await Promise.all([
        supabase.from("roadmap_phases").select("*").order("sort_order"),
        supabase.from("roadmap_milestones").select("*").order("sort_order"),
      ]);
      if (pErr) throw pErr;
      if (mErr) throw mErr;
      return {
        phases: (phases ?? []) as Phase[],
        milestones: (milestones ?? []) as Milestone[],
      };
    },
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["dash-roadmap"] });
  const fail = (e: Error) =>
    toast({ title: "Could not save", description: e.message, variant: "destructive" });

  const addPhase = useMutation({
    mutationFn: async (title: string) => {
      const order = (data?.phases.at(-1)?.sort_order ?? 0) + 1;
      const { error } = await supabase
        .from("roadmap_phases")
        .insert({ title, sort_order: order });
      if (error) throw error;
    },
    onSuccess: () => {
      setNewPhase("");
      invalidate();
    },
    onError: fail,
  });

  const patchPhase = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Phase> }) => {
      const { error } = await supabase.from("roadmap_phases").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: fail,
  });

  const removePhase = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("roadmap_phases").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: fail,
  });

  const addMilestone = useMutation({
    mutationFn: async ({ phaseId, title }: { phaseId: string; title: string }) => {
      const count = data?.milestones.filter((m) => m.phase_id === phaseId).length ?? 0;
      const { error } = await supabase
        .from("roadmap_milestones")
        .insert({ phase_id: phaseId, title, sort_order: count + 1 });
      if (error) throw error;
    },
    onSuccess: (_r, vars) => {
      setNewMilestone((s) => ({ ...s, [vars.phaseId]: "" }));
      invalidate();
    },
    onError: fail,
  });

  const patchMilestone = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Milestone> }) => {
      const { error } = await supabase.from("roadmap_milestones").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: fail,
  });

  const removeMilestone = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("roadmap_milestones").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: fail,
  });

  const phases = data?.phases ?? [];
  const milestones = data?.milestones ?? [];
  const done = phases.filter((p) => p.status === "done").length;
  const active = phases.filter((p) => p.status === "in_progress").length;
  const blocked = phases.filter((p) => p.status === "blocked").length;

  return (
    <>
      <PageHeading
        title="Delivery roadmap"
        description="Phases, milestones, owners, dependencies and how far each one has come."
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Phases" value={phases.length} icon={Flag} />
        <KpiCard label="In progress" value={active} icon={AlarmClock} />
        <KpiCard label="Finished" value={done} icon={CheckCircle2} />
        <KpiCard label="Blocked" value={blocked} icon={Ban} />
      </div>

      {editable && (
        <Panel title="Add a phase">
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (newPhase.trim()) addPhase.mutate(newPhase.trim());
            }}
          >
            <Input
              value={newPhase}
              onChange={(e) => setNewPhase(e.target.value)}
              placeholder="Phase name"
              aria-label="New phase name"
              className="max-w-sm"
            />
            <Button type="submit" disabled={!newPhase.trim() || addPhase.isPending}>
              <Plus className="mr-1.5 h-4 w-4" /> Add phase
            </Button>
          </form>
        </Panel>
      )}

      <div className="mt-6 space-y-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading the roadmap…</p>
        ) : phases.length === 0 ? (
          <EmptyState title="No phases yet" hint="Add the first delivery phase to start tracking." />
        ) : (
          phases.map((phase) => {
            const items = milestones.filter((m) => m.phase_id === phase.id);
            const avg = items.length
              ? Math.round(items.reduce((s, m) => s + (m.completion ?? 0), 0) / items.length)
              : phase.status === "done"
                ? 100
                : 0;
            return (
              <section key={phase.id} className="rounded-xl border bg-card">
                <header className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-semibold text-foreground">
                        {phase.title}
                      </h2>
                      <Badge variant={statusVariant(phase.status)}>{statusLabel(phase.status)}</Badge>
                      {phase.owner && <Badge variant="outline">{phase.owner}</Badge>}
                    </div>
                    {phase.summary && (
                      <p className="mt-1 text-sm text-muted-foreground">{phase.summary}</p>
                    )}
                  </div>
                  <div className="w-40">
                    <Progress value={avg} aria-label={`${phase.title} progress`} />
                    <p className="mt-1 text-right text-xs text-muted-foreground">{avg}%</p>
                  </div>
                  {editable && (
                    <div className="flex items-center gap-2">
                      <Select
                        value={phase.status}
                        onValueChange={(status) => patchPhase.mutate({ id: phase.id, patch: { status } })}
                      >
                        <SelectTrigger className="h-9 w-36" aria-label={`Status for ${phase.title}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUSES.map((s) => (
                            <SelectItem key={s} value={s}>
                              {statusLabel(s)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Delete ${phase.title}`}
                        onClick={() => removePhase.mutate(phase.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </header>

                <div className="px-4 py-3">
                  {items.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No milestones in this phase yet.</p>
                  ) : (
                    <ul className="divide-y">
                      {items.map((m) => (
                        <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate font-medium text-foreground">{m.title}</span>
                              <Badge variant={statusVariant(m.status)}>{statusLabel(m.status)}</Badge>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Owner: {m.owner || "unassigned"}
                              {m.due_date ? ` | due ${new Date(m.due_date).toLocaleDateString()}` : ""}
                              {m.depends_on ? ` | waits on ${m.depends_on}` : ""}
                            </p>
                          </div>
                          <div className="w-28">
                            <Progress value={m.completion} aria-label={`${m.title} completion`} />
                          </div>
                          {editable ? (
                            <div className="flex items-center gap-2">
                              <Input
                                type="number"
                                min={0}
                                max={100}
                                defaultValue={m.completion}
                                aria-label={`Completion percent for ${m.title}`}
                                className="h-9 w-20"
                                onBlur={(e) => {
                                  const value = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                                  if (value !== m.completion)
                                    patchMilestone.mutate({
                                      id: m.id,
                                      patch: {
                                        completion: value,
                                        status: value >= 100 ? "done" : m.status,
                                      },
                                    });
                                }}
                              />
                              <Select
                                value={m.status}
                                onValueChange={(status) =>
                                  patchMilestone.mutate({ id: m.id, patch: { status } })
                                }
                              >
                                <SelectTrigger className="h-9 w-32" aria-label={`Status for ${m.title}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {STATUSES.map((s) => (
                                    <SelectItem key={s} value={s}>
                                      {statusLabel(s)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Delete ${m.title}`}
                                onClick={() => removeMilestone.mutate(m.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">{m.completion}%</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {editable && (
                    <form
                      className="mt-3 flex flex-wrap gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const title = (newMilestone[phase.id] ?? "").trim();
                        if (title) addMilestone.mutate({ phaseId: phase.id, title });
                      }}
                    >
                      <Input
                        value={newMilestone[phase.id] ?? ""}
                        onChange={(e) =>
                          setNewMilestone((s) => ({ ...s, [phase.id]: e.target.value }))
                        }
                        placeholder="New milestone"
                        aria-label={`New milestone in ${phase.title}`}
                        className="max-w-sm"
                      />
                      <Button type="submit" variant="outline" size="sm">
                        <Plus className="mr-1.5 h-4 w-4" /> Add
                      </Button>
                    </form>
                  )}
                </div>
              </section>
            );
          })
        )}
      </div>
    </>
  );
};

export default AdminRoadmap;
