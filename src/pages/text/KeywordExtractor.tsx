import { Search } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const STOP = new Set("a an the and or but if then so because of in on at to from by with for as is are was were be been being have has had do does did will would can could should may might must shall this that these those it its i you he she we they them us our your his her their what which who whom whose not no yes very just about over under up down out into about more most some any all each every few many much".split(" "));

const KeywordExtractor = () => {
  const [text, setText] = useState("");
  const [topN, setTopN] = useState(15);
  const [minLen, setMinLen] = useState(4);

  const keywords = useMemo(() => {
    const words = text.toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];
    const freq: Record<string, number> = {};
    for (const w of words) {
      if (w.length < minLen || STOP.has(w)) continue;
      freq[w] = (freq[w] || 0) + 1;
    }
    return Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, topN);
  }, [text, topN, minLen]);

  const max = keywords[0]?.[1] || 1;

  const copyAll = () => {
    navigator.clipboard.writeText(keywords.map(k => k[0]).join(", "));
    toast.success("Keywords copied!");
  };

  return (
    <ToolPageLayout title="Keyword Extractor" description="Extract the most relevant keywords from any text" icon={Search} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste article, blog post, or document text..." rows={8} />
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium">Top keywords: {topN}</label>
            <Slider value={[topN]} onValueChange={(v) => setTopN(v[0])} min={5} max={50} step={1} className="mt-2" />
          </div>
          <div>
            <label className="text-sm font-medium">Min length: {minLen}</label>
            <Slider value={[minLen]} onValueChange={(v) => setMinLen(v[0])} min={2} max={10} step={1} className="mt-2" />
          </div>
        </div>
        {keywords.length > 0 && (
          <>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Top {keywords.length} keywords</h3>
              <Button size="sm" variant="outline" onClick={copyAll}>Copy all</Button>
            </div>
            <div className="space-y-2">
              {keywords.map(([word, count]) => (
                <div key={word} className="flex items-center gap-3">
                  <Badge variant="outline" className="min-w-[120px] justify-start">{word}</Badge>
                  <div className="flex-1 h-2 bg-muted rounded overflow-hidden">
                    <div className="h-full bg-primary" style={{ width: `${(count / max) * 100}%` }} />
                  </div>
                  <span className="text-sm tabular-nums w-10 text-right">{count}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <FAQSection toolName="Keyword Extractor" />
      <RelatedToolsGrid currentToolHref="/keyword-extractor" />
    </ToolPageLayout>
  );
};
export default KeywordExtractor;
