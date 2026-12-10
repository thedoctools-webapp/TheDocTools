import { Replace } from "lucide-react";
import { useState } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { useRegexEvaluation } from "@/hooks/useRegexEvaluation";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const FindAndReplace = () => {
  const [text, setText] = useState("");
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [useRegex, setUseRegex] = useState(false);
  const [whole, setWhole] = useState(false);

  const escapedPattern = useRegex ? find : escape(find);
  const wholeWord = whole && !useRegex;
  // \\b only knows a to z, so a whole word in another alphabet was never found; look for letters of every language instead.
  const pattern = wholeWord ? `(?<![\\p{L}\\p{M}\\p{N}_])${escapedPattern}(?![\\p{L}\\p{M}\\p{N}_])` : escapedPattern;
  const evaluation = useRegexEvaluation({
    pattern,
    flags: `${caseSensitive ? "g" : "gi"}${wholeWord ? "u" : ""}`,
    text,
    // Outside regex mode "$&" or "$1" in the replacement is plain text, not a reference to the match.
    replacement: useRegex ? replace : replace.replace(/\$/g, "$$$$"),
  }, Boolean(find && text));
  const result = evaluation.result;
  const count = result?.count ?? 0;
  const output = result && !result.error ? result.replaceResult : text;

  const apply = () => {
    if (!result || result.error || count === 0 || evaluation.status === "running") return;
    setText(result.replaceResult);
    toast.success(`${count} replacements made`);
  };
  const copy = () => { navigator.clipboard.writeText(output); toast.success("Copied!"); };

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
          <Button onClick={apply} disabled={!find || evaluation.status === "running" || Boolean(result?.error) || count === 0}>Replace All ({count})</Button>
          <Button variant="outline" onClick={copy}>Copy result</Button>
        </div>
        {evaluation.status === "running" && <p role="status" className="text-sm text-muted-foreground">Checking pattern…</p>}
        {result?.error && <p role="alert" className="text-sm text-destructive">{result.error}</p>}
        <Textarea value={output} readOnly rows={8} className="font-mono text-sm" />
      </div>
      <FAQSection toolName="Find and Replace" />
      <RelatedToolsGrid currentToolHref="/find-and-replace" />
    </ToolPageLayout>
  );
};
export default FindAndReplace;
