import { useState, useMemo } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Square, Copy, Check, Cpu } from "lucide-react";
import { useAiRun, type AiMessage } from "@/hooks/useAiRun";
import { loadPrompt } from "@/lib/ai/prompts";
import { useEngineTool } from "@/hooks/useEngineTool";
import { useEngineToolEligibility } from "@/lib/execution/rollout";
import { toast } from "sonner";
import { ExecutionProgress } from "@/components/execution/ExecutionProgress";
import AiCreditsBanner, { useHasAiCredits } from "@/components/billing/AiCreditsBanner";

const MODELS = [
  { id: "google/gemini-3-flash-preview", label: "Gemini 3 Flash (default)" },
  { id: "google/gemini-3.1-flash-lite", label: "Gemini 3.1 Flash Lite (fastest)" },
  { id: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro (strongest)" },
  { id: "openai/gpt-5-nano", label: "GPT-5 Nano" },
];

const LENGTHS = [
  { id: "short", label: "Short (3 bullet points)" },
  { id: "medium", label: "Medium (paragraph)" },
  { id: "long", label: "Long (detailed summary)" },
];

// UI length -> engine style enum (bullet | paragraph | tldr).
// long maps to paragraph (engine schema has no "detailed" variant; server prompt
// treats paragraph as multi-paragraph when text is long).
const LENGTH_TO_STYLE: Record<string, "bullet" | "paragraph" | "tldr"> = {
  short: "bullet",
  medium: "paragraph",
  long: "paragraph",
};

const TERMINAL = new Set(["succeeded", "failed", "canceled", "dead_lettered", "timed_out"]);

const AiSummarize = () => {
  const [input, setInput] = useState("");
  const [model, setModel] = useState(MODELS[0].id);
  const [length, setLength] = useState("medium");
  const [copied, setCopied] = useState(false);

  const eligibility = useEngineToolEligibility("ai-summarize");
  const useEngine = eligibility.eligible;

  // Legacy path (client streaming via Lovable AI)
  const legacy = useAiRun();
  // Engine path
  const engine = useEngineTool();

  const streaming = useEngine
    ? engine.loading || (!!engine.status && !TERMINAL.has(engine.status))
    : legacy.streaming;

  const engineOutput = useMemo(() => {
    if (!engine.result) return "";
    if (typeof engine.result === "string") return engine.result;
    const r = engine.result as any;
    return r?.summary ?? r?.text ?? r?.output ?? JSON.stringify(r, null, 2);
  }, [engine.result]);

  const output = useEngine ? engineOutput : legacy.output;
  const hasCredits = useHasAiCredits();

  const onSummarize = async () => {
    const trimmed = input.trim();
    if (trimmed.length < 40) {
      toast.error("Paste at least a paragraph of text to summarize.");
      return;
    }
    if (trimmed.length > 40000) {
      toast.error("Text too long. Please trim to 40,000 characters.");
      return;
    }
    if (!hasCredits) {
      toast.error("You're out of AI credits.");
      return;
    }

    if (useEngine) {
      try {
        await engine.run({
          toolSlug: "ai-summarize",
          params: { text: trimmed, style: LENGTH_TO_STYLE[length] ?? "paragraph" },
          priority: "normal",
        });
      } catch {
        // useEngineTool already toasts
      }
      return;
    }

    // Wave B: source the summarization prompt from the ai_prompts registry
    // (ai-summarize.short | .medium | .long). Fall back to inline copy if the
    // registry read fails so a schema outage never blocks the user.
    let systemPrompt: string;
    let userPrompt: string;
    try {
      const p = await loadPrompt(`ai-summarize.${length}`, { text: trimmed });
      systemPrompt = p.system ?? "You are an expert summarizer. Never invent facts. Match the source language.";
      userPrompt = p.user;
    } catch {
      const lengthInstruction =
        length === "short"
          ? "Produce exactly 3 concise bullet points capturing the key ideas."
          : length === "long"
          ? "Produce a detailed multi-paragraph summary that preserves nuance and structure."
          : "Produce a single tight paragraph that captures the essential points.";
      systemPrompt = `You are an expert summarizer. ${lengthInstruction} Never invent facts. Match the source language.`;
      userPrompt = trimmed;
    }

    // The server accepts only the user's own message, so the instruction and
    // the text travel together.
    const messages: AiMessage[] = [
      { role: "user", content: `${systemPrompt}\n\nText to summarize:\n${userPrompt}` },
    ];
    await legacy.run(messages, { model });
  };

  const onCancel = () => {
    if (useEngine) void engine.cancel();
    else legacy.cancel();
  };

  const onCopy = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const statusLabel = useEngine
    ? engine.cached
      ? "Cached result"
      : engine.status
      ? engine.status === "succeeded"
        ? "Complete"
        : `${engine.status}...`
      : "Ready"
    : legacy.streaming
    ? "Streaming..."
    : "Complete";

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-10">
        <div className="container max-w-4xl">
          <div className="mb-8 text-center">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Sparkles className="h-3 w-3" /> AI Tool
            </div>
            <h1 className="font-display text-3xl font-bold sm:text-4xl">AI Summarizer</h1>
            <p className="mt-3 text-muted-foreground">
              Paste any text and get a clean summary. Streams live from Lovable AI.
            </p>
            {useEngine && (
              <div className="mt-3 inline-flex items-center gap-2">
                <Badge variant="secondary" className="gap-1">
                  <Cpu className="h-3 w-3" /> Execution Engine
                </Badge>
                {eligibility.isAdmin && (
                  <span className="text-xs text-muted-foreground">admin bypass</span>
                )}
              </div>
            )}
          </div>

          <div className="mb-4">
            <AiCreditsBanner />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Input</CardTitle>
              <CardDescription>Text, article, transcript | up to 40,000 characters.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Paste your text here..."
                className="min-h-[220px] resize-y"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Length</label>
                  <Select value={length} onValueChange={setLength}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {LENGTHS.map((l) => (
                        <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {!useEngine && (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">Model</label>
                    <Select value={model} onValueChange={setModel}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {MODELS.map((m) => (
                          <SelectItem key={m.id} value={m.id}>{m.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={onSummarize} disabled={streaming || !hasCredits}>
                  <Sparkles className="mr-2 h-4 w-4" />
                  {streaming ? "Summarizing..." : !hasCredits ? "Out of credits" : "Summarize"}
                </Button>
                {streaming && (
                  <Button variant="outline" onClick={onCancel}>
                    <Square className="mr-2 h-4 w-4" /> Stop
                  </Button>
                )}
                <span className="ml-auto self-center text-xs text-muted-foreground">
                  {input.length.toLocaleString()} / 40,000 chars
                </span>
              </div>
            </CardContent>
          </Card>

          {(streaming || output) && (
            <Card className="mt-6">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle className="text-lg">Summary</CardTitle>
                  <CardDescription>{statusLabel}</CardDescription>
                </div>
                {output && (
                  <Button size="sm" variant="ghost" onClick={onCopy}>
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {useEngine && engine.execution?.id && streaming && (
                  <ExecutionProgress executionId={engine.execution.id} />
                )}
                <pre className="whitespace-pre-wrap break-words rounded-lg border bg-muted/30 p-4 text-sm text-foreground">
                  {output || "..."}
                </pre>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default AiSummarize;
