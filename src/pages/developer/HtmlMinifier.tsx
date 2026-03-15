import { useState } from "react";
import { Minimize2 } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const HtmlMinifier = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleMinify = () => {
    if (!input.trim()) { toast.error("Paste HTML first."); return; }
    const minified = input
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/\s+/g, " ")
      .replace(/>\s+</g, "><")
      .trim();
    setOutput(minified);
    toast.success("HTML minified!");
  };

  return (
    <ToolPageLayout title="HTML Minifier" description="Minify HTML by removing whitespace and comments" icon={Minimize2} colorClass="bg-tool-dev-formatter">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste HTML code..." rows={8} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleMinify}>Minify HTML</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={4} className="font-mono text-sm bg-muted/50" />
            <div className="text-xs text-muted-foreground">
              Original: {input.length} chars → Minified: {output.length} chars ({Math.round((1 - output.length / input.length) * 100)}% smaller)
            </div>
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste HTML code", "Click Minify HTML", "Copy the minified result"]} />
      <FAQSection toolName="HTML Minifier" />
      <RelatedToolsGrid currentToolHref="/html-minifier" />
    </ToolPageLayout>
  );
};

export default HtmlMinifier;
