import { Replace } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const FindAndReplace = () => {
  const [text, setText] = useState("");
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [useRegex, setUseRegex] = useState(false);
  const [whole, setWhole] = useState(false);

  const result = useMemo(() => {
    if (!find) return { output: text, count: 0 };
    try {
      let pattern = useRegex ? find : escape(find);
      if (whole) pattern = `\\b${pattern}\\b`;
      const re = new RegExp(pattern, caseSensitive ? "g" : "gi");
      const matches = text.match(re);
      return { output: text.replace(re, replace), count: matches?.length || 0 };
    } catch {
      return { output: text, count: -1 };
    }
  }, [text, find, replace, caseSensitive, useRegex, whole]);

  const apply = () => { setText(result.output); toast.success(`${result.count} replacements made`); };
  const copy = () => { navigator.clipboard.writeText(result.output); toast.success("Copied!"); };

  return (
    <ToolPageLayout title="Find and Replace" description="Advanced find and replace with regex and case options" icon={Replace} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} placeholder="Paste your text..." />
        <div className="grid md:grid-cols-2 gap-3">
          <Input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find..." />
          <Input value={replace} onChange={(e) => setReplace(e.target.value)} placeholder="Replace with..." />
        </div>
        <div className="flex flex-wrap gap-4">
          <div className="flex items-center gap-2"><Switch id="cs" checked={caseSensitive} onCheckedChange={setCaseSensitive} /><Label htmlFor="cs">Case sensitive</Label></div>
          <div className="flex items-center gap-2"><Switch id="re" checked={useRegex} onCheckedChange={setUseRegex} /><Label htmlFor="re">Regex</Label></div>
          <div className="flex items-center gap-2"><Switch id="wh" checked={whole} onCheckedChange={setWhole} disabled={useRegex} /><Label htmlFor="wh">Whole word</Label></div>
        </div>
        <div className="flex gap-2 items-center">
          <Button onClick={apply} disabled={!find || result.count === 0 || result.count === -1}>Replace All ({result.count >= 0 ? result.count : "invalid"})</Button>
          <Button variant="outline" onClick={copy}>Copy result</Button>
        </div>
        <Textarea value={result.output} readOnly rows={8} className="font-mono text-sm" />
      </div>
      <FAQSection toolName="Find and Replace" />
      <RelatedToolsGrid currentToolHref="/find-and-replace" />
    </ToolPageLayout>
  );
};
export default FindAndReplace;
