import { useState } from "react";
import { Code } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const HtmlEncoder = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleEncode = () => {
    if (!input) { toast.error("Enter HTML first."); return; }
    const el = document.createElement("div");
    el.innerText = input;
    setOutput(el.innerHTML);
    toast.success("HTML encoded!");
  };

  return (
    <ToolPageLayout title="HTML Encoder" description="Encode special characters to HTML entities" icon={Code} colorClass="bg-tool-dev-encoding">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Enter HTML to encode..." rows={6} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleEncode}>Encode HTML</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={6} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Enter HTML code", "Click Encode HTML", "Copy the encoded result"]} />
      <FAQSection toolName="HTML Encoder" />
      <RelatedToolsGrid currentToolHref="/html-encoder" />
    </ToolPageLayout>
  );
};

export default HtmlEncoder;
