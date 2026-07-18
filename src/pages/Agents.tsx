// Wave H | User-facing agents page: run an ai_agents definition and view step trace.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SEOHead from "@/components/SEOHead";
import { toast } from "sonner";

interface Agent {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  allowed_tools: string[];
  max_steps: number;
}

interface Step {
  id: string;
  step_number: number;
  step_type: "text" | "tool_call" | "tool_result" | "error";
  tool_name: string | null;
  input: unknown;
  output: unknown;
}

export default function Agents() {
  const [selected, setSelected] = useState<string>("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [runId, setRunId] = useState<string | null>(null);
  const [finalText, setFinalText] = useState<string>("");

  const { data: agents = [] } = useQuery({
    queryKey: ["agents-active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_agents")
        .select("id, slug, name, description, allowed_tools, max_steps")
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return data as Agent[];
    },
  });

  const { data: steps = [] } = useQuery({
    queryKey: ["agent-steps", runId],
    enabled: !!runId,
    refetchInterval: (q) => {
      const data = q.state.data as Step[] | undefined;
      return data && data.some((s) => s.step_type === "text") ? false : 1500;
    },
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_agent_steps")
        .select("id, step_number, step_type, tool_name, input, output")
        .eq("run_id", runId!)
        .order("step_number");
      if (error) throw error;
      return data as Step[];
    },
  });

  const activeAgent = agents.find((a) => a.slug === selected);

  async function run() {
    if (!selected || !input.trim()) return;
    setBusy(true);
    setRunId(null); setFinalText("");
    try {
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) { toast.error("Sign in first"); return; }
      const res = await supabase.functions.invoke("ai-agent-run", {
        body: { agent_slug: selected, input: input.trim() },
      });
      if (res.error) throw res.error;
      const data = res.data as { run_id: string; final_text: string; steps_used: number };
      setRunId(data.run_id);
      setFinalText(data.final_text);
      toast.success(`Completed in ${data.steps_used} step(s)`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(`Agent run failed: ${msg}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      <SEOHead title="AI Agents" description="Run tool-using AI agents." />
      <div>
        <h1 className="text-3xl font-bold">AI Agents</h1>
        <p className="text-muted-foreground">
          Run a specialized assistant that can call tools like knowledge search or web fetch.
        </p>
      </div>

      <Card className="p-4 space-y-3">
        <div>
          <Label>Agent</Label>
          <Select value={selected} onValueChange={setSelected}>
            <SelectTrigger><SelectValue placeholder="Choose an agent" /></SelectTrigger>
            <SelectContent>
              {agents.map((a) => (
                <SelectItem key={a.id} value={a.slug}>{a.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {activeAgent && (
            <div className="mt-2 space-y-1">
              {activeAgent.description && (
                <p className="text-sm text-muted-foreground">{activeAgent.description}</p>
              )}
              <div className="flex gap-1 flex-wrap">
                {activeAgent.allowed_tools.map((t) => (
                  <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>
                ))}
                <Badge variant="outline" className="text-xs">max {activeAgent.max_steps} steps</Badge>
              </div>
            </div>
          )}
        </div>
        <div>
          <Label>Input</Label>
          <Textarea
            rows={4}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask the agent to do something..."
          />
        </div>
        <Button disabled={busy || !selected || !input.trim()} onClick={run}>
          {busy ? "Running..." : "Run agent"}
        </Button>
      </Card>

      {runId && (
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Trace</h2>
            <Badge variant="outline" className="text-xs">{runId.slice(0, 8)}</Badge>
          </div>
          {steps.length === 0 ? (
            <p className="text-sm text-muted-foreground">Waiting for steps...</p>
          ) : (
            <div className="space-y-2">
              {steps.map((s) => (
                <div key={s.id} className="border rounded p-3 text-sm">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="text-xs">#{s.step_number}</Badge>
                    <Badge
                      variant={s.step_type === "error" ? "destructive" : "secondary"}
                      className="text-xs"
                    >
                      {s.step_type}
                    </Badge>
                    {s.tool_name && (
                      <Badge variant="outline" className="text-xs">{s.tool_name}</Badge>
                    )}
                  </div>
                  {s.input != null && s.step_type === "tool_call" && (
                    <pre className="text-xs bg-muted p-2 rounded overflow-x-auto">
                      {JSON.stringify(s.input, null, 2)}
                    </pre>
                  )}
                  {s.output != null && (
                    <pre className="text-xs bg-muted p-2 rounded overflow-x-auto max-h-64">
                      {typeof s.output === "string"
                        ? s.output
                        : JSON.stringify(s.output, null, 2)}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
          {finalText && (
            <div className="border-t pt-3">
              <div className="text-xs text-muted-foreground mb-1">Final answer</div>
              <div className="whitespace-pre-wrap text-sm">{finalText}</div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
