import { useState } from "react";
import { Code } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const JsonMinifier = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleMinify = () => {
    if (!input.trim()) { toast.error("Paste JSON first."); return; }
    try {
      setOutput(JSON.stringify(JSON.parse(input)));
      toast.success("JSON minified!");
    } catch {
      toast.error("Invalid JSON.");
    }
  };

  return (
    <ToolPageLayout title="JSON Minifier" description="Minify JSON by removing whitespace and formatting" icon={Code} colorClass="bg-tool-dev-json">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste JSON to minify..." rows={8} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleMinify}>Minify JSON</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={4} className="font-mono text-sm bg-muted/50" />
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>Original: {input.length} chars</span>
              <span>Minified: {output.length} chars</span>
              <span>Saved: {Math.round((1 - output.length / input.length) * 100)}%</span>
            </div>
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy Result</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste your JSON data", "Click Minify JSON", "Copy the compact result"]} />
      <FAQSection toolName="JSON Minifier" />
      <RelatedToolsGrid currentToolHref="/json-minifier" />
    </ToolPageLayout>
  );
};

export default JsonMinifier;
