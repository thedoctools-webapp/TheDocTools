import { useState } from "react";
import { ArrowUpDown } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import CodeEditor from "@/components/CodeEditor";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const LineSorter = () => {
  const [text, setText] = useState("");
  const [unique, setUnique] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(true);

  const sort = (reverse = false) => {
    if (!text.trim()) { toast.error("Enter text first."); return; }
    let lines = text.split("\n");
    if (unique) lines = [...new Set(lines)];
    const cmp = caseSensitive ? (a: string, b: string) => a.localeCompare(b) : (a: string, b: string) => a.toLowerCase().localeCompare(b.toLowerCase());
    lines.sort(cmp);
    if (reverse) lines.reverse();
    setText(lines.join("\n"));
    toast.success(`Lines sorted! ${unique ? "(duplicates removed)" : ""}`);
  };

  const shuffle = () => {
    const lines = text.split("\n");
    for (let i = lines.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [lines[i], lines[j]] = [lines[j], lines[i]]; }
    setText(lines.join("\n"));
    toast.success("Lines shuffled!");
  };

  return (
    <ToolPageLayout title="Line Sorter" description="Sort lines of text alphabetically" icon={ArrowUpDown} colorClass="bg-tool-dev-text">
      <div className="space-y-4 py-6">
        <CodeEditor value={text} onChange={setText} label="Text Lines" placeholder="Enter text with multiple lines..." showClearButton showStats minHeight={200} />
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <Switch id="unique" checked={unique} onCheckedChange={setUnique} />
            <Label htmlFor="unique" className="text-sm">Remove duplicates</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="case" checked={caseSensitive} onCheckedChange={setCaseSensitive} />
            <Label htmlFor="case" className="text-sm">Case sensitive</Label>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button onClick={() => sort(false)}>Sort A → Z</Button>
          <Button onClick={() => sort(true)} variant="outline">Sort Z → A</Button>
          <Button onClick={shuffle} variant="outline">Shuffle</Button>
        </div>
      </div>
      <HowToUseSection steps={["Enter or paste multi-line text", "Toggle options (unique, case sensitive)", "Click Sort A→Z, Z→A, or Shuffle"]} />
      <FAQSection toolName="Line Sorter" />
      <RelatedToolsGrid currentToolHref="/line-sorter" />
    </ToolPageLayout>
  );
};

export default LineSorter;
