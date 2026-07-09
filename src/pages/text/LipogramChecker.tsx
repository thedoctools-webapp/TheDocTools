import { Search } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const LipogramChecker = () => {
  const [text, setText] = useState("");
  const [forbidden, setForbidden] = useState("e");

  const { html, count, valid } = useMemo(() => {
    const f = new Set(forbidden.toLowerCase().split("").filter(c => /\w/.test(c)));
    let count = 0;
    const out = text.split("").map(ch => {
      if (f.has(ch.toLowerCase())) {
        count++;
        return `<mark class="bg-danger-subtle text-danger rounded px-0.5">${ch}</mark>`;
      }
      return ch;
    }).join("");
    return { html: out, count, valid: count === 0 && text.length > 0 };
  }, [text, forbidden]);

  return (
    <ToolPageLayout title="Lipogram Checker" description="Verify text avoids specified letters | constrained writing tool" icon={Search} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <div>
          <label className="text-sm font-medium mb-1 block">Forbidden letters</label>
          <Input value={forbidden} onChange={(e) => setForbidden(e.target.value)} maxLength={26} className="max-w-xs font-mono" />
        </div>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} placeholder="Type text without the forbidden letter..." />
        {text && (
          <>
            <div className={`p-3 rounded-lg border-2 ${valid ? "border-success/40 bg-success-subtle" : "border-danger/40 bg-danger-subtle"}`}>
              {valid ? <span className="font-semibold text-success">Valid lipogram | no forbidden letters found</span> : <span><strong>{count}</strong> forbidden character{count !== 1 ? "s" : ""} found</span>}
            </div>
            <div className="border rounded-lg p-4 leading-relaxed whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: html }} />
          </>
        )}
      </div>
      <FAQSection toolName="Lipogram Checker" />
      <RelatedToolsGrid currentToolHref="/lipogram-checker" />
    </ToolPageLayout>
  );
};
export default LipogramChecker;
