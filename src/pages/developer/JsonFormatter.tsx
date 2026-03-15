import { useState } from "react";
import { Code } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const JsonFormatter = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [indent, setIndent] = useState(2);

  const handleFormat = () => {
    if (!input.trim()) { toast.error("Paste JSON first."); return; }
    try {
      const parsed = JSON.parse(input);
      setOutput(JSON.stringify(parsed, null, indent));
      toast.success("JSON formatted!");
    } catch {
      toast.error("Invalid JSON.");
    }
  };

  return (
    <ToolPageLayout title="JSON Formatter" description="Format and beautify JSON data with customizable indentation" icon={Code} colorClass="bg-tool-dev-json">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste your JSON here..." rows={8} className="font-mono text-sm" />
        <div className="flex items-center gap-3">
          <Button onClick={handleFormat}>Format JSON</Button>
          <select value={indent} onChange={(e) => setIndent(Number(e.target.value))} className="rounded-md border bg-background px-3 py-2 text-sm">
            <option value={2}>2 spaces</option>
            <option value={4}>4 spaces</option>
            <option value={1}>1 tab</option>
          </select>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={12} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy Result</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste your JSON data into the input field", "Select indentation level", "Click Format JSON", "Copy the formatted result"]} />
      <FAQSection toolName="JSON Formatter" />
      <RelatedToolsGrid currentToolHref="/json-formatter" />
    </ToolPageLayout>
  );
};

export default JsonFormatter;
