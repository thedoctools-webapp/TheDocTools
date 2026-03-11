import { useState } from "react";
import { ArrowUpDown } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const conversions = [
  { label: "UPPERCASE", fn: (t: string) => t.toUpperCase() },
  { label: "lowercase", fn: (t: string) => t.toLowerCase() },
  { label: "Title Case", fn: (t: string) => t.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()) },
  { label: "Sentence case", fn: (t: string) => t.toLowerCase().replace(/(^\s*|[.!?]\s+)(\w)/g, (_, p, c) => p + c.toUpperCase()) },
  { label: "aLtErNaTiNg", fn: (t: string) => t.split("").map((c, i) => i % 2 === 0 ? c.toLowerCase() : c.toUpperCase()).join("") },
  { label: "InVeRsE", fn: (t: string) => t.split("").map((c) => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join("") },
];

const CaseConverter = () => {
  const [text, setText] = useState("");

  const handleConvert = (fn: (t: string) => string) => {
    if (!text.trim()) { toast.error("Enter some text first."); return; }
    setText(fn(text));
    toast.success("Text converted!");
  };

  const handleCopy = () => { navigator.clipboard.writeText(text); toast.success("Copied!"); };

  return (
    <ToolPageLayout title="Case Converter" description="Convert text between uppercase, lowercase and more" icon={ArrowUpDown} colorClass="bg-tool-case-convert">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste your text here..." rows={8} className="text-sm" />
        <div className="flex flex-wrap gap-2">
          {conversions.map((c) => (
            <Button key={c.label} variant="outline" size="sm" onClick={() => handleConvert(c.fn)}>{c.label}</Button>
          ))}
        </div>
        <div className="flex gap-2">
          <Button onClick={handleCopy} variant="secondary" size="sm" disabled={!text}>Copy to Clipboard</Button>
          <Button onClick={() => setText("")} variant="ghost" size="sm">Clear</Button>
        </div>
      </div>
      <FAQSection toolName="Case Converter" />
      <RelatedToolsGrid currentToolHref="/case-converter" />
    </ToolPageLayout>
  );
};

export default CaseConverter;
