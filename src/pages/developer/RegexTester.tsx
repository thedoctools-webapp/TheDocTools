import { useState, useMemo } from "react";
import { Code, BookOpen } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import CodeEditor from "@/components/CodeEditor";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

const COMMON_PATTERNS = [
  { name: "Email", pattern: "[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}" },
  { name: "URL", pattern: "https?://[\\w.-]+(?:\\.[\\w]+)+[/\\w.-]*" },
  { name: "IP Address", pattern: "\\b\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\b" },
  { name: "Phone", pattern: "\\+?\\d{1,3}[-.\\s]?\\(?\\d{1,4}\\)?[-.\\s]?\\d{1,4}[-.\\s]?\\d{1,9}" },
  { name: "Date (YYYY-MM-DD)", pattern: "\\d{4}-\\d{2}-\\d{2}" },
  { name: "Hex Color", pattern: "#[0-9a-fA-F]{3,8}" },
];

const RegexTester = () => {
  const [pattern, setPattern] = useState("");
  const [flags, setFlags] = useState("g");
  const [text, setText] = useState("");
  const [replacement, setReplacement] = useState("");
  const [mode, setMode] = useState<"match" | "replace">("match");

  const result = useMemo(() => {
    if (!pattern || !text) return { matches: [], error: "", groups: [] as string[][], highlighted: text };
    try {
      const regex = new RegExp(pattern, flags);
      const matches: { match: string; index: number; groups: string[] }[] = [];
      let m;
      if (flags.includes("g")) {
        while ((m = regex.exec(text)) !== null) {
          matches.push({ match: m[0], index: m.index, groups: m.slice(1) });
          if (!m[0]) regex.lastIndex++;
        }
      } else {
        m = regex.exec(text);
        if (m) matches.push({ match: m[0], index: m.index, groups: m.slice(1) });
      }

      // Build highlighted text with spans
      let highlighted = text;
      if (matches.length > 0) {
        const parts: string[] = [];
        let lastEnd = 0;
        for (const match of matches) {
          parts.push(text.slice(lastEnd, match.index));
          parts.push(`\u00AB${match.match}\u00BB`);
          lastEnd = match.index + match.match.length;
        }
        parts.push(text.slice(lastEnd));
        highlighted = parts.join("");
      }

      return { matches, error: "", highlighted };
    } catch (e: any) {
      return { matches: [], error: e.message, highlighted: text };
    }
  }, [pattern, flags, text]);

  const replaceResult = useMemo(() => {
    if (mode !== "replace" || !pattern || !text || !replacement) return "";
    try {
      const regex = new RegExp(pattern, flags);
      return text.replace(regex, replacement);
    } catch { return ""; }
  }, [pattern, flags, text, replacement, mode]);

  return (
    <ToolPageLayout title="Regex Tester" description="Test regex with live matching, capture groups, and replace mode" icon={Code} colorClass="bg-tool-dev-web">
      <div className="space-y-4 py-6">
        <div className="flex gap-2 flex-wrap">
          <Input value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="Enter regex pattern..." className="font-mono text-sm flex-1 min-w-[200px]" />
          <Input value={flags} onChange={(e) => setFlags(e.target.value)} placeholder="Flags" className="font-mono text-sm w-20" />
        </div>

        {/* Common patterns library */}
        <div className="flex flex-wrap gap-1.5">
          {COMMON_PATTERNS.map((p) => (
            <Button key={p.name} variant="outline" size="sm" className="text-xs h-7" onClick={() => { setPattern(p.pattern); toast.success(`Pattern: ${p.name}`); }}>
              <BookOpen className="h-3 w-3 mr-1" />{p.name}
            </Button>
          ))}
        </div>

        <Tabs value={mode} onValueChange={(v) => setMode(v as any)}>
          <TabsList>
            <TabsTrigger value="match">Match</TabsTrigger>
            <TabsTrigger value="replace">Replace</TabsTrigger>
          </TabsList>
          <TabsContent value="match" className="space-y-4">
            <CodeEditor value={text} onChange={setText} placeholder="Enter test string..." label="Test String" minHeight={150} maxHeight={300} />
          </TabsContent>
          <TabsContent value="replace" className="space-y-4">
            <CodeEditor value={text} onChange={setText} placeholder="Enter test string..." label="Test String" minHeight={150} maxHeight={300} />
            <Input value={replacement} onChange={(e) => setReplacement(e.target.value)} placeholder="Replacement string (supports $1, $2...)" className="font-mono text-sm" />
            {replaceResult && (
              <CodeEditor value={replaceResult} readOnly label="Replace Result" minHeight={100} maxHeight={200} />
            )}
          </TabsContent>
        </Tabs>

        {result.error && <div className="text-sm text-destructive rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-2 font-mono">{result.error}</div>}

        {result.matches.length > 0 && (
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-4 py-2 border-b border-border bg-muted/30">
              <span className="text-sm font-medium text-foreground">{result.matches.length} match(es)</span>
            </div>
            <div className="divide-y divide-border max-h-64 overflow-y-auto">
              {result.matches.map((m, i) => (
                <div key={i} className="px-4 py-2 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-muted-foreground">#{i + 1}</span>
                    <span className="font-mono text-sm text-foreground bg-primary/10 px-1.5 rounded">{m.match}</span>
                    <span className="text-xs text-muted-foreground">at index {m.index}</span>
                  </div>
                  {m.groups.length > 0 && (
                    <div className="flex gap-2 ml-6">
                      {m.groups.map((g, gi) => (
                        <span key={gi} className="text-xs font-mono text-accent bg-accent/10 px-1.5 py-0.5 rounded">
                          ${gi + 1}: {g || "(empty)"}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Highlighted text preview */}
        {pattern && text && result.matches.length > 0 && (
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground mb-2 font-medium">Highlighted matches (between guillemets):</p>
            <p className="font-mono text-sm text-foreground whitespace-pre-wrap break-all leading-6">
              {result.highlighted}
            </p>
          </div>
        )}

        {pattern && text && result.matches.length === 0 && !result.error && (
          <div className="text-sm text-muted-foreground px-4 py-3 rounded-lg bg-muted/30">No matches found.</div>
        )}
      </div>
      <HowToUseSection steps={["Enter a regex pattern or pick from common patterns", "Set flags (g, i, m, etc.)", "Enter test text to see live matches", "Switch to Replace mode for find-and-replace", "View capture groups and match indices"]} />
      <FAQSection toolName="Regex Tester" />
      <RelatedToolsGrid currentToolHref="/regex-tester" />
    </ToolPageLayout>
  );
};

export default RegexTester;
