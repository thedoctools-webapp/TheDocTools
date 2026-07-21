// Phase 16 | Personal workflow inbox — items awaiting my action.
import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  listInstancesAssignedToMe,
  transition,
  type WorkflowInstance,
  type WorkflowDefinition,
} from "@/lib/workflow";

interface Row extends WorkflowInstance {
  def?: WorkflowDefinition;
}

export default function WorkflowInbox() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const items = await listInstancesAssignedToMe();
      const defIds = Array.from(new Set(items.map((i) => i.definition_id)));
      const { data: defs } = defIds.length
        ? await supabase.from("workflow_definitions").select("*").in("id", defIds)
        : { data: [] as unknown };
      const byId = new Map((defs as WorkflowDefinition[] | null ?? []).map((d) => [d.id, d]));
      setRows(items.map((i) => ({ ...i, def: byId.get(i.definition_id) })));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const act = async (id: string, action: string) => {
    try {
      await transition(id, action);
      toast.success(`Applied ${action}`);
      load();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  return (
    <div className="container mx-auto max-w-4xl px-4 py-10">
      <Helmet><title>Workflow Inbox | DocTools</title></Helmet>
      <h1 className="mb-2 font-heading text-3xl font-bold">Workflow Inbox</h1>
      <p className="mb-6 text-sm text-muted-foreground">Approvals and reviews assigned to you.</p>
      {loading && <p className="text-sm text-muted-foreground">Loading...</p>}
      {!loading && rows.length === 0 && (
        <Card className="p-8 text-center text-sm text-muted-foreground">Nothing awaits your action. Nice.</Card>
      )}
      <ul className="space-y-3">
        {rows.map((r) => {
          const actions = (r.def?.transitions ?? []).filter((t) => t.from === r.current_state);
          return (
            <li key={r.id}>
              <Card className="p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge>{r.current_state}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {r.def?.slug ?? "workflow"} | {r.target_type}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-xs text-muted-foreground">{r.target_id}</div>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Updated {new Date(r.updated_at).toLocaleString()}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {actions.length === 0 && (
                    <span className="text-xs text-muted-foreground">Terminal state | no actions available.</span>
                  )}
                  {actions.map((t) => (
                    <Button key={t.action} size="sm" variant="outline" onClick={() => act(r.id, t.action)}>
                      {t.action} &rarr; {t.to}
                    </Button>
                  ))}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
