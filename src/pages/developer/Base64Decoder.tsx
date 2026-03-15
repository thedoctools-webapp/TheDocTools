import { useState } from "react";
import { Unlock } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const Base64Decoder = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleDecode = () => {
    if (!input) { toast.error("Enter Base64 first."); return; }
    try {
      setOutput(decodeURIComponent(escape(atob(input.trim()))));
      toast.success("Decoded!");
    } catch { toast.error("Invalid Base64 string."); }
  };

  return (
    <ToolPageLayout title="Base64 Decoder" description="Decode Base64 strings to plain text" icon={Unlock} colorClass="bg-tool-dev-encoding">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste Base64 string..." rows={6} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleDecode}>Decode Base64</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={4} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste a Base64 string", "Click Decode Base64", "Copy the decoded text"]} />
      <FAQSection toolName="Base64 Decoder" />
      <RelatedToolsGrid currentToolHref="/base64-decoder" />
    </ToolPageLayout>
  );
};

export default Base64Decoder;
