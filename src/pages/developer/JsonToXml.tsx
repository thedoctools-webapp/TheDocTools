import { useState } from "react";
import { Code } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const toXml = (obj: any, tag = "root", indent = 0): string => {
  const pad = "  ".repeat(indent);
  if (Array.isArray(obj)) {
    return obj.map(item => toXml(item, "item", indent)).join("\n");
  }
  if (typeof obj === "object" && obj !== null) {
    const inner = Object.entries(obj).map(([k, v]) => toXml(v, k, indent + 1)).join("\n");
    return `${pad}<${tag}>\n${inner}\n${pad}</${tag}>`;
  }
  return `${pad}<${tag}>${String(obj).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</${tag}>`;
};

const JsonToXml = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleConvert = () => {
    if (!input.trim()) { toast.error("Paste JSON first."); return; }
    try {
      const parsed = JSON.parse(input);
      setOutput(`<?xml version="1.0" encoding="UTF-8"?>\n${toXml(parsed)}`);
      toast.success("Converted to XML!");
    } catch {
      toast.error("Invalid JSON.");
    }
  };

  return (
    <ToolPageLayout title="JSON to XML" description="Convert JSON data to XML format" icon={Code} colorClass="bg-tool-dev-json">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste JSON here..." rows={8} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleConvert}>Convert to XML</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={10} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy XML</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste JSON data", "Click Convert to XML", "Copy the XML result"]} />
      <FAQSection toolName="JSON to XML Converter" />
      <RelatedToolsGrid currentToolHref="/json-to-xml" />
    </ToolPageLayout>
  );
};

export default JsonToXml;
