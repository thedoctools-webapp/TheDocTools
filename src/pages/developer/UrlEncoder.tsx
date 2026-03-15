import { useState } from "react";
import { Globe } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const UrlEncoder = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleEncode = () => {
    if (!input) { toast.error("Enter text first."); return; }
    setOutput(encodeURIComponent(input));
    toast.success("URL encoded!");
  };

  return (
    <ToolPageLayout title="URL Encoder" description="Encode text for safe use in URLs" icon={Globe} colorClass="bg-tool-dev-encoding">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Enter text to URL encode..." rows={4} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleEncode}>Encode URL</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={4} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Enter text to encode", "Click Encode URL", "Copy the encoded result"]} />
      <FAQSection toolName="URL Encoder" />
      <RelatedToolsGrid currentToolHref="/url-encoder" />
    </ToolPageLayout>
  );
};

export default UrlEncoder;
