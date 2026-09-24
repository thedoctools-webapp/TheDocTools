// Support helper: staff paste a customer issue, the model classifies urgency
// and drafts a suggested resolution. Output is a draft for a human to review.
import { useState } from "react";
import { Loader2, Sparkles, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { aiGatewayGenerate } from "@/lib/ai/gateway";
import { toast } from "sonner";

type Triage = {
  urgency: "low" | "normal" | "high" | "critical";
  category: string;
  reason: string;
  draft: string;
};

const SYSTEM = `You are a support triage assistant for DocTools, a browser-based document and file tool suite where files are processed locally and never uploaded.
Classify the customer issue and draft a reply. Respond with ONLY a JSON object, no code fences:
{"urgency":"low|normal|high|critical","category":"short label","reason":"one sentence on why this urgency","draft":"polite reply to the customer under 150 words with concrete next steps"}
Urgency guide: critical = outage, data loss, security or billing charged wrongly; high = paid user blocked; normal = a tool misbehaves with a workaround; low = question or feedback. Do not use em-dashes.`;

const variant = (u: Triage["urgency"]) =>
  u === "critical" || u === "high" ? "destructive" : u === "normal" ? "default" : "secondary";

const SupportTriage = () => {
  const [issue, setIssue] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Triage | null>(null);

  const run = async () => {
    const text = issue.trim();
    if (text.length < 10) return toast.error("Describe the issue in a bit more detail.");
    setBusy(true);
    setResult(null);
    try {
      const res = await aiGatewayGenerate({
        system: SYSTEM,
        prompt: `Customer issue:\n${text.slice(0, 4000)}`,
        metadata: { feature: "support_triage" },
      });
      const match = res.text.match(/\{[\s\S]*\}/);
      if (!match) throw new Error("The assistant returned an unexpected answer.");
      const parsed = JSON.parse(match[0]) as Triage;
      if (!["low", "normal", "high", "critical"].includes(parsed.urgency)) parsed.urgency = "normal";
      setResult(parsed);
    } catch (e) {
      const msg = (e as Error).message;
      toast.error(
        msg.includes("402") ? "AI credits are used up for now." : msg.includes("429") ? "Too many requests, try again shortly." : "Could not analyse the issue. Try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 p-4">
      <Textarea
        value={issue}
        onChange={(e) => setIssue(e.target.value)}
        placeholder="Paste or describe the customer's issue"
        aria-label="Customer issue description"
        rows={5}
      />
      <Button onClick={run} disabled={busy}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
        Classify and draft reply
      </Button>
      {result && (
        <div className="space-y-2 rounded-lg border bg-muted/40 p-3" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={variant(result.urgency)} className="capitalize">{result.urgency} urgency</Badge>
            <Badge variant="outline">{result.category}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">{result.reason}</p>
          <p className="whitespace-pre-wrap text-sm text-foreground">{result.draft}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigator.clipboard.writeText(result.draft).then(() => toast.success("Draft copied"))}
          >
            <Copy className="mr-2 h-4 w-4" /> Copy draft
          </Button>
          <p className="text-xs text-muted-foreground">AI draft. Review before sending.</p>
        </div>
      )}
    </div>
  );
};

export default SupportTriage;
