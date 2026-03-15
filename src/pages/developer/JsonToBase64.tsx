import { useState } from "react";
import { Code } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const JsonToBase64 = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleConvert = () => {
    if (!input.trim()) { toast.error("Paste JSON first."); return; }
    try {
      JSON.parse(input);
      setOutput(btoa(unescape(encodeURIComponent(input))));
      toast.success("Converted to Base64!");
    } catch {
      toast.error("Invalid JSON.");
    }
  };

  return (
    <ToolPageLayout title="JSON to Base64" description="Encode JSON data as a Base64 string" icon={Code} colorClass="bg-tool-dev-json">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste JSON here..." rows={8} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleConvert}>Encode to Base64</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={4} className="font-mono text-sm bg-muted/50 break-all" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy Base64</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste valid JSON", "Click Encode to Base64", "Copy the encoded string"]} />
      <FAQSection toolName="JSON to Base64 Encoder" />
      <RelatedToolsGrid currentToolHref="/json-to-base64" />
    </ToolPageLayout>
  );
};

export default JsonToBase64;
