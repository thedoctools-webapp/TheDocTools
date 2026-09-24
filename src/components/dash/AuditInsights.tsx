// Admin helper: summarises the currently filtered audit rows plus any notes the
// admin adds, flags suspicious patterns and recommends next actions. Draft only.
import { useState } from "react";
import { Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { aiGatewayGenerate } from "@/lib/ai/gateway";
import { toast } from "sonner";

type Row = { created_at: string; actor_id: string | null; action: string; entity_type: string; entity_id: string | null };
type Insight = {
  risk: "none" | "low" | "medium" | "high";
  summary: string;
  findings: string[];
  actions: string[];
};

const SYSTEM = `You are a security analyst reviewing an append-only audit log for DocTools, a browser-based file tool suite.
Given filters, admin notes and a list of events (time | actor prefix | action | entity), identify suspicious activity such as repeated failed sign-ins or recovery codes, sudden role changes, admin actions at odd hours, mass exports, or suspensions.
Respond with ONLY a JSON object, no code fences:
{"risk":"none|low|medium|high","summary":"2-3 sentences","findings":["up to 5 specific observations citing actions and actors"],"actions":["up to 5 concrete next steps"]}
Do not invent events that are not listed. Do not use em-dashes.`;

const tone = (r: Insight["risk"]) => (r === "high" ? "destructive" : r === "medium" ? "default" : "secondary");

const AuditInsights = ({ rows, filters }: { rows: Row[]; filters: Record<string, string> }) => {
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Insight | null>(null);

  const run = async () => {
    if (!rows.length && !notes.trim()) return toast.error("No events to review. Adjust the filters or add event details.");
    setBusy(true);
    setResult(null);
    try {
      const lines = rows
        .slice(0, 200)
        .map((r) => `${r.created_at} | ${r.actor_id ? r.actor_id.slice(0, 8) : "system"} | ${r.action} | ${r.entity_type}${r.entity_id ? ":" + String(r.entity_id).slice(0, 8) : ""}`)
        .join("\n");
      const res = await aiGatewayGenerate({
        system: SYSTEM,
        prompt: `Filters: ${JSON.stringify(filters)}\nAdmin notes: ${notes.trim().slice(0, 2000) || "none"}\nEvents (${rows.length}):\n${lines}`,
        metadata: { feature: "audit_insights" },
      });
      const m = res.text.match(/\{[\s\S]*\}/);
      if (!m) throw new Error("unexpected answer");
      const p = JSON.parse(m[0]) as Insight;
      if (!["none", "low", "medium", "high"].includes(p.risk)) p.risk = "low";
      p.findings = (p.findings ?? []).slice(0, 5);
      p.actions = (p.actions ?? []).slice(0, 5);
      setResult(p);
    } catch (e) {
      const msg = (e as Error).message;
      toast.error(msg.includes("402") ? "AI credits are used up for now." : msg.includes("429") ? "Too many requests, try again shortly." : "Could not review the events. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mb-4 space-y-3 rounded-xl border bg-card p-4" aria-label="AI activity review">
      <div className="flex items-center gap-2">
        <ShieldAlert className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold">AI activity review</h2>
        <span className="text-xs text-muted-foreground">Reviews the {Math.min(rows.length, 200)} events on screen</span>
      </div>
      <Textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={2}
        placeholder="Optional: add context, e.g. a customer reported an unexpected sign-in yesterday"
        aria-label="Extra event details"
      />
      <Button onClick={run} disabled={busy} size="sm">
        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Summarise suspicious activity
      </Button>
      {result && (
        <div className="space-y-2 rounded-lg border bg-muted/40 p-3 text-sm" aria-live="polite">
          <Badge variant={tone(result.risk)} className="capitalize">{result.risk} risk</Badge>
          <p className="text-foreground">{result.summary}</p>
          {result.findings.length > 0 && (
            <div><p className="font-medium">Findings</p><ul className="list-disc pl-5 text-muted-foreground">{result.findings.map((f, i) => <li key={i}>{f}</li>)}</ul></div>
          )}
          {result.actions.length > 0 && (
            <div><p className="font-medium">Recommended next steps</p><ul className="list-disc pl-5 text-muted-foreground">{result.actions.map((f, i) => <li key={i}>{f}</li>)}</ul></div>
          )}
          <p className="text-xs text-muted-foreground">AI summary. Verify against the log before acting.</p>
        </div>
      )}
    </section>
  );
};

export default AuditInsights;
