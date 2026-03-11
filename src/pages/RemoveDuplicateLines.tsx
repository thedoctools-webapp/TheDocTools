import { useState } from "react";
import { Copy } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const RemoveDuplicateLines = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleProcess = () => {
    if (!input.trim()) { toast.error("Enter some text first."); return; }
    const lines = input.split("\n");
    const seen = new Set<string>();
    const unique = lines.filter((line) => {
      const trimmed = line.trim();
      if (trimmed === "") return true; // keep blank lines
      if (seen.has(trimmed)) return false;
      seen.add(trimmed);
      return true;
    });
    const removed = lines.length - unique.length;
    setOutput(unique.join("\n"));
    toast.success(`Removed ${removed} duplicate line${removed !== 1 ? "s" : ""}.`);
  };

  const handleCopy = () => { navigator.clipboard.writeText(output); toast.success("Copied!"); };

  return (
    <ToolPageLayout title="Remove Duplicate Lines" description="Remove repeated lines from your text" icon={Copy} colorClass="bg-tool-dedup">
      <div className="space-y-4 py-6">
        <div>
          <label className="text-sm font-medium text-foreground">Input Text</label>
          <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste your text with duplicate lines..." rows={8} className="mt-1 text-sm font-mono" />
        </div>
        <Button onClick={handleProcess} size="lg" className="w-full">Remove Duplicates</Button>
        {output && (
          <div>
            <label className="text-sm font-medium text-foreground">Result</label>
            <Textarea value={output} readOnly rows={8} className="mt-1 text-sm font-mono" />
            <div className="mt-2 flex gap-2">
              <Button onClick={handleCopy} variant="secondary" size="sm">Copy Result</Button>
              <Button onClick={() => { setInput(""); setOutput(""); }} variant="ghost" size="sm">Clear</Button>
            </div>
          </div>
        )}
      </div>
      <FAQSection toolName="Remove Duplicate Lines" />
      <RelatedToolsGrid currentToolHref="/remove-duplicate-lines" />
    </ToolPageLayout>
  );
};

export default RemoveDuplicateLines;
