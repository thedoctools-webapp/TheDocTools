import { useState } from "react";
import { Trash2, Play, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useFileLifecycleRules } from "@/hooks/useFileLifecycleRules";
import type { LifecycleAction, LifecycleScope } from "@/lib/files/lifecycle";

const SCOPES: LifecycleScope[] = ["user-files", "tool-outputs", "temp-uploads", "all"];
const ACTIONS: LifecycleAction[] = ["archive", "soft_delete", "hard_delete"];

export function LifecycleRulesPanel({ className }: { className?: string }) {
  const { rules, loading, busy, save, toggle, remove, tick } = useFileLifecycleRules();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [scope, setScope] = useState<LifecycleScope>("temp-uploads");
  const [action, setAction] = useState<LifecycleAction>("soft_delete");
  const [afterDays, setAfterDays] = useState(30);

  const add = async () => {
    if (!name.trim()) return;
    try {
      await save({ name, scope, action, after_days: afterDays, is_active: true });
      setName("");
      toast({ title: "Rule saved" });
    } catch (e) {
      toast({ title: "Save failed", description: e instanceof Error ? e.message : String(e), variant: "destructive" });
    }
  };

  const runTick = async () => {
    try {
      const res = await tick();
      toast({ title: "Lifecycle tick complete", description: `${res.processed} rules processed` });
    } catch (e) {
      toast({ title: "Tick failed", description: e instanceof Error ? e.message : String(e), variant: "destructive" });
    }
  };

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold">Retention rules</h3>
          <p className="text-sm text-muted-foreground">Automate archival and cleanup of stored files.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void runTick()} disabled={busy}>
          <Play className="h-4 w-4 mr-1" /> Run now
        </Button>
      </div>

      <div className="rounded-lg border p-4 mb-4 space-y-3 bg-muted/30">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
          <Input
            placeholder="Rule name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="md:col-span-2"
          />
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as LifecycleScope)}
            className="h-10 rounded-md border bg-background px-3 text-sm"
          >
            {SCOPES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select
            value={action}
            onChange={(e) => setAction(e.target.value as LifecycleAction)}
            className="h-10 rounded-md border bg-background px-3 text-sm"
          >
            {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <Input
            type="number"
            min={1}
            value={afterDays}
            onChange={(e) => setAfterDays(Number(e.target.value) || 1)}
            placeholder="Days"
          />
        </div>
        <Button size="sm" onClick={() => void add()} disabled={busy || !name.trim()}>
          <Plus className="h-4 w-4 mr-1" /> Add rule
        </Button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading rules...</p>
      ) : rules.length === 0 ? (
        <p className="text-sm text-muted-foreground">No lifecycle rules configured.</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {rules.map((r) => (
            <li key={r.id} className="p-3 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium truncate">{r.name}</span>
                  <Badge variant="outline">{r.scope}</Badge>
                  <Badge variant="secondary">{r.action}</Badge>
                  <span className="text-xs text-muted-foreground">after {r.after_days}d</span>
                </div>
              </div>
              <Switch
                checked={r.is_active}
                onCheckedChange={(v) => void toggle(r.id, v)}
                aria-label="Toggle rule"
              />
              <Button
                size="icon"
                variant="ghost"
                onClick={() => void remove(r.id)}
                aria-label="Delete rule"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
