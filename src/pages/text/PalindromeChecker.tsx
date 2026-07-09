import { Repeat } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { CheckCircle2, XCircle } from "lucide-react";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const PalindromeChecker = () => {
  const [text, setText] = useState("");
  const [ignoreCase, setIgnoreCase] = useState(true);
  const [ignoreSpaces, setIgnoreSpaces] = useState(true);
  const [ignorePunct, setIgnorePunct] = useState(true);

  const result = useMemo(() => {
    if (!text) return null;
    let s = text;
    if (ignoreCase) s = s.toLowerCase();
    if (ignoreSpaces) s = s.replace(/\s+/g, "");
    if (ignorePunct) s = s.replace(/[^\w]/g, "");
    const reversed = s.split("").reverse().join("");
    return { isPalindrome: s === reversed && s.length > 0, normalized: s, reversed };
  }, [text, ignoreCase, ignoreSpaces, ignorePunct]);

  return (
    <ToolPageLayout title="Palindrome Checker" description="Check if text reads the same forwards and backwards" icon={Repeat} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Try: A man a plan a canal Panama" className="text-lg h-14" />
        <div className="flex flex-wrap gap-4">
          <div className="flex items-center gap-2"><Switch id="ic" checked={ignoreCase} onCheckedChange={setIgnoreCase} /><Label htmlFor="ic">Ignore case</Label></div>
          <div className="flex items-center gap-2"><Switch id="is" checked={ignoreSpaces} onCheckedChange={setIgnoreSpaces} /><Label htmlFor="is">Ignore spaces</Label></div>
          <div className="flex items-center gap-2"><Switch id="ip" checked={ignorePunct} onCheckedChange={setIgnorePunct} /><Label htmlFor="ip">Ignore punctuation</Label></div>
        </div>
        {result && (
          <div className={`rounded-lg p-6 border-2 ${result.isPalindrome ? "border-success/40 bg-success-subtle" : "border-danger/40 bg-danger-subtle"}`}>
            <div className="flex items-center gap-3 mb-4">
              {result.isPalindrome ? <CheckCircle2 className="h-8 w-8 text-success" aria-hidden="true" /> : <XCircle className="h-8 w-8 text-danger" aria-hidden="true" />}
              <div className="text-2xl font-bold">{result.isPalindrome ? "It's a palindrome!" : "Not a palindrome"}</div>
            </div>
            <div className="text-sm space-y-1 font-mono">
              <div><span className="text-muted-foreground">Normalized:</span> {result.normalized || "(empty)"}</div>
              <div><span className="text-muted-foreground">Reversed:</span> {result.reversed || "(empty)"}</div>
            </div>
          </div>
        )}
      </div>
      <FAQSection toolName="Palindrome Checker" />
      <RelatedToolsGrid currentToolHref="/palindrome-checker" />
    </ToolPageLayout>
  );
};
export default PalindromeChecker;
