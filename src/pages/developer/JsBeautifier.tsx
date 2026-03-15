import { useState } from "react";
import { Code } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const beautifyJs = (code: string): string => {
  let result = "";
  let indent = 0;
  let inString = false;
  let stringChar = "";
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (inString) {
      result += c;
      if (c === stringChar && code[i - 1] !== "\\") inString = false;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") { inString = true; stringChar = c; result += c; continue; }
    if (c === "{" || c === "[") { result += c + "\n" + "  ".repeat(++indent); continue; }
    if (c === "}" || c === "]") { result += "\n" + "  ".repeat(--indent) + c; continue; }
    if (c === ";") { result += ";\n" + "  ".repeat(indent); continue; }
    if (c === ",") { result += ",\n" + "  ".repeat(indent); continue; }
    result += c;
  }
  return result.replace(/\n\s*\n/g, "\n").trim();
};

const JsBeautifier = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleBeautify = () => {
    if (!input.trim()) { toast.error("Paste JavaScript first."); return; }
    setOutput(beautifyJs(input));
    toast.success("JavaScript beautified!");
  };

  return (
    <ToolPageLayout title="JavaScript Beautifier" description="Format and indent JavaScript code" icon={Code} colorClass="bg-tool-dev-formatter">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste JavaScript code..." rows={8} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleBeautify}>Beautify JS</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); }}>Clear</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={12} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste JavaScript code", "Click Beautify JS", "Copy the formatted result"]} />
      <FAQSection toolName="JavaScript Beautifier" />
      <RelatedToolsGrid currentToolHref="/js-beautifier" />
    </ToolPageLayout>
  );
};

export default JsBeautifier;
