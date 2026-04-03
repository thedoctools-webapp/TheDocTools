import { useState, useMemo } from "react";
import { GitCompare } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import CodeEditor from "@/components/CodeEditor";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface DiffLine { type: "same" | "added" | "removed"; text: string; lineA?: number; lineB?: number; }

const computeDiff = (a: string, b: string): DiffLine[] => {
  const linesA = a.split("\n");
  const linesB = b.split("\n");
  // Simple LCS-based diff
  const m = linesA.length, n = linesB.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++)
      dp[i][j] = linesA[i - 1] === linesB[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);

  const result: DiffLine[] = [];
  let i = m, j = n;
  const stack: DiffLine[] = [];
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && linesA[i - 1] === linesB[j - 1]) {
      stack.push({ type: "same", text: linesA[i - 1], lineA: i, lineB: j });
      i--; j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      stack.push({ type: "added", text: linesB[j - 1], lineB: j });
      j--;
    } else {
      stack.push({ type: "removed", text: linesA[i - 1], lineA: i });
      i--;
    }
  }
  return stack.reverse();
};

const computeWordDiff = (a: string, b: string): DiffLine[] => {
  const wordsA = a.split(/(\s+)/);
  const wordsB = b.split(/(\s+)/);
  const result: DiffLine[] = [];
  const max = Math.max(wordsA.length, wordsB.length);
  for (let i = 0; i < max; i++) {
    if (i >= wordsA.length) result.push({ type: "added", text: wordsB[i] });
    else if (i >= wordsB.length) result.push({ type: "removed", text: wordsA[i] });
    else if (wordsA[i] === wordsB[i]) result.push({ type: "same", text: wordsA[i] });
    else { result.push({ type: "removed", text: wordsA[i] }); result.push({ type: "added", text: wordsB[i] }); }
  }
  return result;
};

const TextDiffChecker = () => {
  const [textA, setTextA] = useState("");
  const [textB, setTextB] = useState("");
  const [diffMode, setDiffMode] = useState<"line" | "word">("line");
  const [viewMode, setViewMode] = useState<"unified" | "side">("unified");

  const diff = useMemo(() => {
    if (!textA && !textB) return [];
    return diffMode === "line" ? computeDiff(textA, textB) : computeWordDiff(textA, textB);
  }, [textA, textB, diffMode]);

  const stats = useMemo(() => {
    const added = diff.filter(d => d.type === "added").length;
    const removed = diff.filter(d => d.type === "removed").length;
    const same = diff.filter(d => d.type === "same").length;
    return { added, removed, same, total: diff.length };
  }, [diff]);

  const colors = {
    same: "",
    added: "bg-accent/10 text-accent dark:text-accent",
    removed: "bg-destructive/10 text-destructive",
  };

  const prefixes = { same: " ", added: "+", removed: "-" };

  return (
    <ToolPageLayout title="Text Diff Checker" description="Compare texts with LCS diff, word-level diffs, and side-by-side view" icon={GitCompare} colorClass="bg-tool-dev-text">
      <div className="space-y-4 py-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CodeEditor value={textA} onChange={setTextA} placeholder="Original text..." label="Original" minHeight={200} maxHeight={400} />
          <CodeEditor value={textB} onChange={setTextB} placeholder="Modified text..." label="Modified" minHeight={200} maxHeight={400} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-border overflow-hidden">
            <button onClick={() => setDiffMode("line")} className={cn("px-3 py-1.5 text-xs font-medium transition-colors", diffMode === "line" ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted")}>Line</button>
            <button onClick={() => setDiffMode("word")} className={cn("px-3 py-1.5 text-xs font-medium transition-colors", diffMode === "word" ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted")}>Word</button>
          </div>
          <div className="flex rounded-lg border border-border overflow-hidden">
            <button onClick={() => setViewMode("unified")} className={cn("px-3 py-1.5 text-xs font-medium transition-colors", viewMode === "unified" ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted")}>Unified</button>
            <button onClick={() => setViewMode("side")} className={cn("px-3 py-1.5 text-xs font-medium transition-colors", viewMode === "side" ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted")}>Side by Side</button>
          </div>
          {diff.length > 0 && (
            <div className="flex gap-3 ml-auto text-xs font-mono">
              <span className="text-accent">+{stats.added}</span>
              <span className="text-destructive">-{stats.removed}</span>
              <span className="text-muted-foreground">~{stats.same}</span>
            </div>
          )}
        </div>

        {diff.length > 0 && viewMode === "unified" && (
          <div className="rounded-xl border border-border overflow-hidden">
            <div className="max-h-96 overflow-y-auto">
              {diff.map((line, i) => (
                <div key={i} className={cn("px-3 py-0.5 font-mono text-xs flex gap-2", colors[line.type])}>
                  <span className="w-4 text-center text-muted-foreground/50 select-none">{prefixes[line.type]}</span>
                  <span className="whitespace-pre-wrap break-all">{line.text || " "}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {diff.length > 0 && viewMode === "side" && (
          <div className="grid grid-cols-2 gap-0 rounded-xl border border-border overflow-hidden">
            <div className="border-r border-border max-h-96 overflow-y-auto">
              {diff.filter(d => d.type !== "added").map((line, i) => (
                <div key={i} className={cn("px-3 py-0.5 font-mono text-xs", line.type === "removed" ? colors.removed : "")}>
                  <span className="whitespace-pre-wrap break-all">{line.text || " "}</span>
                </div>
              ))}
            </div>
            <div className="max-h-96 overflow-y-auto">
              {diff.filter(d => d.type !== "removed").map((line, i) => (
                <div key={i} className={cn("px-3 py-0.5 font-mono text-xs", line.type === "added" ? colors.added : "")}>
                  <span className="whitespace-pre-wrap break-all">{line.text || " "}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste original text on the left", "Paste modified text on the right", "Choose line-level or word-level diff", "Switch between unified and side-by-side views"]} />
      <FAQSection toolName="Text Diff Checker" />
      <RelatedToolsGrid currentToolHref="/text-diff-checker" />
    </ToolPageLayout>
  );
};

export default TextDiffChecker;
