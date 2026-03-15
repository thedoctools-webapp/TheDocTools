import { useState } from "react";
import { Lock } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const Base64Encoder = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleEncode = () => {
    if (!input) { toast.error("Enter text first."); return; }
    try {
      setOutput(btoa(unescape(encodeURIComponent(input))));
      toast.success("Encoded!");
    } catch { toast.error("Encoding failed."); }
  };

  return (
    <ToolPageLayout title="Base64 Encoder" description="Encode text to Base64 format" icon={Lock} colorClass="bg-tool-dev-encoding">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Enter text to encode..." rows={6} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleEncode}>Encode to Base64</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={4} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Enter or paste text", "Click Encode to Base64", "Copy the encoded result"]} />
      <FAQSection toolName="Base64 Encoder" />
      <RelatedToolsGrid currentToolHref="/base64-encoder" />
    </ToolPageLayout>
  );
};

export default Base64Encoder;
