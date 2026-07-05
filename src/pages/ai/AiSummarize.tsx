import { useState } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sparkles, Square, Copy, Check } from "lucide-react";
import { useAiRun, type AiMessage } from "@/hooks/useAiRun";
import { toast } from "sonner";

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

const AiSummarize = () => {
  const [input, setInput] = useState("");
  const [model, setModel] = useState(MODELS[0].id);
  const [length, setLength] = useState("medium");
  const [copied, setCopied] = useState(false);
  const { run, cancel, streaming, output } = useAiRun();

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
    const lengthInstruction =
      length === "short"
        ? "Produce exactly 3 concise bullet points capturing the key ideas."
        : length === "long"
        ? "Produce a detailed multi-paragraph summary that preserves nuance and structure."
        : "Produce a single tight paragraph that captures the essential points.";

    const messages: AiMessage[] = [
      {
        role: "system",
        content: `You are an expert summarizer. ${lengthInstruction} Never invent facts. Match the source language.`,
      },
      { role: "user", content: trimmed },
    ];
    await run(messages, { model });
  };

  const onCopy = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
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
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={onSummarize} disabled={streaming}>
                  <Sparkles className="mr-2 h-4 w-4" />
                  {streaming ? "Summarizing..." : "Summarize"}
                </Button>
                {streaming && (
                  <Button variant="outline" onClick={cancel}>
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
                  <CardDescription>
                    {streaming ? "Streaming..." : "Complete"}
                  </CardDescription>
                </div>
                {output && (
                  <Button size="sm" variant="ghost" onClick={onCopy}>
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                )}
              </CardHeader>
              <CardContent>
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
