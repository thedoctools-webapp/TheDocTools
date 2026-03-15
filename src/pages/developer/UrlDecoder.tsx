import { useState } from "react";
import { Globe } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const UrlDecoder = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleDecode = () => {
    if (!input) { toast.error("Enter encoded URL first."); return; }
    try {
      setOutput(decodeURIComponent(input));
      toast.success("URL decoded!");
    } catch { toast.error("Invalid URL encoding."); }
  };

  return (
    <ToolPageLayout title="URL Decoder" description="Decode URL-encoded strings to plain text" icon={Globe} colorClass="bg-tool-dev-encoding">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste URL-encoded text..." rows={4} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleDecode}>Decode URL</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={4} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste URL-encoded text", "Click Decode URL", "Copy the decoded result"]} />
      <FAQSection toolName="URL Decoder" />
      <RelatedToolsGrid currentToolHref="/url-decoder" />
    </ToolPageLayout>
  );
};

export default UrlDecoder;
