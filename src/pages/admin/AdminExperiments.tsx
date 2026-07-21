// Phase 13 | Admin console for A/B experiments — CRUD + live results with lift.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Beaker, Play, Pause, Square, Trash2, Plus } from "lucide-react";

type Variant = { key: string; weight: number };
type Experiment = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  status: "draft" | "running" | "paused" | "ended";
  variants: Variant[];
  traffic_allocation: number;
  primary_metric: string;
  winner_variant: string | null;
  created_at: string;
};

type Results = {
  variant: string;
  exposures: number;
  conversions: number;
  rate: number;
};

// Wilson lower bound 95% for a quick significance signal.
function wilson(pos: number, n: number): number {
  if (n === 0) return 0;
  const z = 1.96;
  const p = pos / n;
  const denom = 1 + (z * z) / n;
  const centre = p + (z * z) / (2 * n);
  const margin = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n);
  return (centre - margin) / denom;
}

export default function AdminExperiments() {
  const [items, setItems] = useState<Experiment[]>([]);
  const [selected, setSelected] = useState<Experiment | null>(null);
  const [results, setResults] = useState<Results[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    key: "",
    name: "",
    description: "",
    primary_metric: "conversion",
    variants: '[{"key":"control","weight":50},{"key":"treatment","weight":50}]',
    traffic_allocation: 1.0,
  });

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("experiments")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setItems((data as any) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const loadResults = async (exp: Experiment) => {
    setSelected(exp);
    setResults([]);
    // Exposures come from experiment_assignments.
    const { data: assigns } = await supabase
      .from("experiment_assignments")
      .select("variant, session_id")
      .eq("experiment_id", exp.id);
    const exposures = new Map<string, Set<string>>();
    (assigns ?? []).forEach((r: any) => {
      const s = exposures.get(r.variant) ?? new Set();
      s.add(r.session_id);
      exposures.set(r.variant, s);
    });
    // Conversions come from analytics_events.
    const { data: evs } = await supabase
      .from("analytics_events")
      .select("session_id, properties")
      .eq("event_name", "experiment_conversion");
    const conversions = new Map<string, Set<string>>();
    (evs ?? []).forEach((r: any) => {
      const props = r.properties ?? {};
      if (props.experiment !== exp.key) return;
      // Match this session to its assigned variant.
      const matchVariant = [...exposures.entries()].find(([, sids]) => sids.has(r.session_id))?.[0];
      if (!matchVariant) return;
      const s = conversions.get(matchVariant) ?? new Set();
      s.add(r.session_id);
      conversions.set(matchVariant, s);
    });
    const rows: Results[] = exp.variants.map((v) => {
      const n = exposures.get(v.key)?.size ?? 0;
      const c = conversions.get(v.key)?.size ?? 0;
      return { variant: v.key, exposures: n, conversions: c, rate: n > 0 ? c / n : 0 };
    });
    setResults(rows);
  };

  const setStatus = async (exp: Experiment, status: Experiment["status"]) => {
    const patch: any = { status };
    if (status === "running" && !exp.status.match(/running|paused/)) patch.start_at = new Date().toISOString();
    if (status === "ended") patch.end_at = new Date().toISOString();
    const { error } = await supabase.from("experiments").update(patch).eq("id", exp.id);
    if (error) return toast.error(error.message);
    toast.success(`Experiment ${status}`);
    load();
  };

  const remove = async (exp: Experiment) => {
    if (!confirm(`Delete experiment "${exp.name}"?`)) return;
    const { error } = await supabase.from("experiments").delete().eq("id", exp.id);
    if (error) return toast.error(error.message);
    if (selected?.id === exp.id) setSelected(null);
    load();
  };

  const create = async () => {
    let variants: Variant[];
    try {
      variants = JSON.parse(form.variants);
      if (!Array.isArray(variants) || variants.length < 2) throw new Error();
    } catch {
      return toast.error("Variants must be a JSON array with at least 2 entries");
    }
    const { error } = await supabase.from("experiments").insert({
      key: form.key.trim(),
      name: form.name.trim(),
      description: form.description || null,
      primary_metric: form.primary_metric,
      variants: variants as any,
      traffic_allocation: form.traffic_allocation,
      status: "draft",
    });
    if (error) return toast.error(error.message);
    toast.success("Experiment created");
    setCreating(false);
    setForm({ ...form, key: "", name: "", description: "" });
    load();
  };

  const winner = useMemo(() => {
    if (results.length < 2) return null;
    const sorted = [...results].sort((a, b) => wilson(b.conversions, b.exposures) - wilson(a.conversions, a.exposures));
    const [top, next] = sorted;
    if (top.exposures < 100) return { variant: top.variant, confident: false };
    const lift = next.rate > 0 ? (top.rate - next.rate) / next.rate : 0;
    return { variant: top.variant, lift, confident: wilson(top.conversions, top.exposures) > next.rate };
  }, [results]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            <Link to="/admin/console" className="hover:underline">Admin console</Link> | Experiments
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight flex items-center gap-2">
            <Beaker className="h-7 w-7 text-primary" />
            A/B Experiments
          </h1>
          <p className="text-sm text-muted-foreground">
            Hash-based deterministic assignment. Exposures via SDK, conversions via <code>trackConversion()</code>.
          </p>
        </div>
        <Button onClick={() => setCreating(true)} className="gap-2">
          <Plus className="h-4 w-4" /> New experiment
        </Button>
      </header>

      {creating && (
        <Card>
          <CardHeader><CardTitle className="text-lg">New experiment</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label>Key (stable identifier)</Label>
                <Input value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} placeholder="hero-cta-v1" />
              </div>
              <div>
                <Label>Name</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Hero CTA copy" />
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <Label>Primary metric</Label>
                <Input value={form.primary_metric} onChange={(e) => setForm({ ...form, primary_metric: e.target.value })} />
              </div>
              <div>
                <Label>Traffic allocation (0-1)</Label>
                <Input type="number" step="0.05" min="0" max="1" value={form.traffic_allocation}
                  onChange={(e) => setForm({ ...form, traffic_allocation: parseFloat(e.target.value) })} />
              </div>
            </div>
            <div>
              <Label>Variants (JSON)</Label>
              <Textarea value={form.variants} onChange={(e) => setForm({ ...form, variants: e.target.value })} rows={3} />
            </div>
            <div className="flex gap-2">
              <Button onClick={create}>Create</Button>
              <Button variant="ghost" onClick={() => setCreating(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-lg">All experiments</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading|</p>
            ) : items.length === 0 ? (
              <p className="text-sm text-muted-foreground">No experiments yet.</p>
            ) : (
              <div className="space-y-2">
                {items.map((exp) => (
                  <button
                    key={exp.id}
                    onClick={() => loadResults(exp)}
                    className={`w-full rounded-md border p-3 text-left transition-colors hover:border-primary/60 ${selected?.id === exp.id ? "border-primary/70 bg-primary/5" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{exp.name}</div>
                        <div className="text-xs text-muted-foreground truncate">{exp.key} | {exp.variants.length} variants</div>
                      </div>
                      <Badge variant={exp.status === "running" ? "default" : "secondary"}>{exp.status}</Badge>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              {selected ? `Results | ${selected.name}` : "Select an experiment"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!selected ? (
              <p className="text-sm text-muted-foreground">Pick an experiment on the left.</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {selected.status !== "running" && (
                    <Button size="sm" onClick={() => setStatus(selected, "running")} className="gap-1">
                      <Play className="h-3 w-3" /> Start
                    </Button>
                  )}
                  {selected.status === "running" && (
                    <Button size="sm" variant="secondary" onClick={() => setStatus(selected, "paused")} className="gap-1">
                      <Pause className="h-3 w-3" /> Pause
                    </Button>
                  )}
                  {selected.status !== "ended" && (
                    <Button size="sm" variant="secondary" onClick={() => setStatus(selected, "ended")} className="gap-1">
                      <Square className="h-3 w-3" /> End
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => remove(selected)} className="gap-1 text-destructive">
                    <Trash2 className="h-3 w-3" /> Delete
                  </Button>
                </div>

                <div className="overflow-hidden rounded-md border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-3 py-2 text-left">Variant</th>
                        <th className="px-3 py-2 text-right">Exposures</th>
                        <th className="px-3 py-2 text-right">Conversions</th>
                        <th className="px-3 py-2 text-right">Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.map((r) => (
                        <tr key={r.variant} className="border-t">
                          <td className="px-3 py-2 font-medium">{r.variant}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{r.exposures}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{r.conversions}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{(r.rate * 100).toFixed(2)}%</td>
                        </tr>
                      ))}
                      {results.length === 0 && (
                        <tr><td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">No exposures recorded yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {winner && (
                  <div className="rounded-md bg-muted/40 p-3 text-sm">
                    Leading variant: <b>{winner.variant}</b>
                    {"lift" in winner && winner.lift !== undefined && (
                      <> | lift {(winner.lift * 100).toFixed(1)}%</>
                    )}
                    {" "}| {winner.confident ? "statistically leading (Wilson 95%)" : "not yet significant"}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
