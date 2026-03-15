import { useState } from "react";
import { Code } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const jsonToCsv = (json: any[]): string => {
  if (!json.length) return "";
  const headers = Object.keys(json[0]);
  const rows = json.map(row => headers.map(h => {
    const val = String(row[h] ?? "");
    return val.includes(",") || val.includes('"') || val.includes("\n") ? `"${val.replace(/"/g, '""')}"` : val;
  }).join(","));
  return [headers.join(","), ...rows].join("\n");
};

const JsonToCsv = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleConvert = () => {
    if (!input.trim()) { toast.error("Paste JSON first."); return; }
    try {
      const parsed = JSON.parse(input);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      setOutput(jsonToCsv(arr));
      toast.success("Converted to CSV!");
    } catch {
      toast.error("Invalid JSON. Provide an array of objects.");
    }
  };

  return (
    <ToolPageLayout title="JSON to CSV" description="Convert JSON arrays to CSV format" icon={Code} colorClass="bg-tool-dev-json">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder='Paste JSON array, e.g. [{"name":"John","age":30}]' rows={8} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleConvert}>Convert to CSV</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={8} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy CSV</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste a JSON array of objects", "Click Convert to CSV", "Copy or download the CSV result"]} />
      <FAQSection toolName="JSON to CSV Converter" />
      <RelatedToolsGrid currentToolHref="/json-to-csv" />
    </ToolPageLayout>
  );
};

export default JsonToCsv;
