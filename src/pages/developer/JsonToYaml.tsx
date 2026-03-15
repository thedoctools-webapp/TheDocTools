import { useState } from "react";
import { Code } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const toYaml = (obj: any, indent = 0): string => {
  const pad = "  ".repeat(indent);
  if (obj === null || obj === undefined) return "null";
  if (typeof obj === "string") return obj.includes("\n") || obj.includes(":") ? `"${obj.replace(/"/g, '\\"')}"` : obj;
  if (typeof obj !== "object") return String(obj);
  if (Array.isArray(obj)) return obj.map(item => `${pad}- ${toYaml(item, indent + 1).trimStart()}`).join("\n");
  return Object.entries(obj).map(([k, v]) => {
    const val = toYaml(v, indent + 1);
    return typeof v === "object" && v !== null ? `${pad}${k}:\n${val}` : `${pad}${k}: ${val}`;
  }).join("\n");
};

const JsonToYaml = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleConvert = () => {
    if (!input.trim()) { toast.error("Paste JSON first."); return; }
    try {
      setOutput(toYaml(JSON.parse(input)));
      toast.success("Converted to YAML!");
    } catch {
      toast.error("Invalid JSON.");
    }
  };

  return (
    <ToolPageLayout title="JSON to YAML" description="Convert JSON data to YAML format" icon={Code} colorClass="bg-tool-dev-json">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste JSON here..." rows={8} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleConvert}>Convert to YAML</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={10} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy YAML</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste JSON data", "Click Convert to YAML", "Copy the YAML output"]} />
      <FAQSection toolName="JSON to YAML Converter" />
      <RelatedToolsGrid currentToolHref="/json-to-yaml" />
    </ToolPageLayout>
  );
};

export default JsonToYaml;
