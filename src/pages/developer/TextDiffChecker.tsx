import { useState } from "react";
import { GitCompare } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

interface DiffLine { type: "same" | "added" | "removed"; text: string; }

const computeDiff = (a: string, b: string): DiffLine[] => {
  const linesA = a.split("\n");
  const linesB = b.split("\n");
  const result: DiffLine[] = [];
  const max = Math.max(linesA.length, linesB.length);
  for (let i = 0; i < max; i++) {
    if (i >= linesA.length) { result.push({ type: "added", text: linesB[i] }); }
    else if (i >= linesB.length) { result.push({ type: "removed", text: linesA[i] }); }
    else if (linesA[i] === linesB[i]) { result.push({ type: "same", text: linesA[i] }); }
    else { result.push({ type: "removed", text: linesA[i] }); result.push({ type: "added", text: linesB[i] }); }
  }
  return result;
};

const TextDiffChecker = () => {
  const [textA, setTextA] = useState("");
  const [textB, setTextB] = useState("");
  const [diff, setDiff] = useState<DiffLine[]>([]);

  const handleCompare = () => {
    if (!textA && !textB) { toast.error("Enter text in both fields."); return; }
    setDiff(computeDiff(textA, textB));
    toast.success("Diff computed!");
  };

  const colors = { same: "", added: "bg-green-500/10 text-green-700 dark:text-green-400", removed: "bg-red-500/10 text-red-700 dark:text-red-400 line-through" };

  return (
    <ToolPageLayout title="Text Diff Checker" description="Compare two texts and highlight differences" icon={GitCompare} colorClass="bg-tool-dev-text">
      <div className="space-y-4 py-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Textarea value={textA} onChange={(e) => setTextA(e.target.value)} placeholder="Original text..." rows={8} className="font-mono text-sm" />
          <Textarea value={textB} onChange={(e) => setTextB(e.target.value)} placeholder="Modified text..." rows={8} className="font-mono text-sm" />
        </div>
        <Button onClick={handleCompare}>Compare</Button>
        {diff.length > 0 && (
          <div className="rounded-lg border overflow-hidden">
            <div className="max-h-96 overflow-y-auto">
              {diff.map((line, i) => (
                <div key={i} className={`px-3 py-1 font-mono text-xs ${colors[line.type]}`}>
                  <span className="mr-2 text-muted-foreground">{line.type === "added" ? "+" : line.type === "removed" ? "-" : " "}</span>
                  {line.text || " "}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste original text on the left", "Paste modified text on the right", "Click Compare to see differences"]} />
      <FAQSection toolName="Text Diff Checker" />
      <RelatedToolsGrid currentToolHref="/text-diff-checker" />
    </ToolPageLayout>
  );
};

export default TextDiffChecker;
