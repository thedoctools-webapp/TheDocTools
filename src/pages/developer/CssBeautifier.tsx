import { useState } from "react";
import { Code } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const beautifyCss = (css: string): string => {
  return css
    .replace(/\s*{\s*/g, " {\n  ")
    .replace(/\s*}\s*/g, "\n}\n\n")
    .replace(/;\s*/g, ";\n  ")
    .replace(/\n  \n}/g, "\n}")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

const CssBeautifier = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleBeautify = () => {
    if (!input.trim()) { toast.error("Paste CSS first."); return; }
    setOutput(beautifyCss(input));
    toast.success("CSS beautified!");
  };

  return (
    <ToolPageLayout title="CSS Beautifier" description="Format and indent CSS code for readability" icon={Code} colorClass="bg-tool-dev-formatter">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste CSS code..." rows={8} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleBeautify}>Beautify CSS</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={12} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste CSS code", "Click Beautify CSS", "Copy the formatted result"]} />
      <FAQSection toolName="CSS Beautifier" />
      <RelatedToolsGrid currentToolHref="/css-beautifier" />
    </ToolPageLayout>
  );
};

export default CssBeautifier;
