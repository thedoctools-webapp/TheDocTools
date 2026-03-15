import { useState } from "react";
import { Code } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const HtmlDecoder = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleDecode = () => {
    if (!input) { toast.error("Enter encoded HTML first."); return; }
    const el = document.createElement("div");
    el.innerHTML = input;
    setOutput(el.textContent || el.innerText || "");
    toast.success("HTML decoded!");
  };

  return (
    <ToolPageLayout title="HTML Decoder" description="Decode HTML entities to plain text" icon={Code} colorClass="bg-tool-dev-encoding">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste HTML entities..." rows={6} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleDecode}>Decode HTML</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={6} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste HTML-encoded text", "Click Decode HTML", "Copy the decoded result"]} />
      <FAQSection toolName="HTML Decoder" />
      <RelatedToolsGrid currentToolHref="/html-decoder" />
    </ToolPageLayout>
  );
};

export default HtmlDecoder;
