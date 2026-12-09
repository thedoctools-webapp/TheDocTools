import { Hash } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const syllables = (word: string) => {
  word = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!word) return 0;
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const m = word.match(/[aeiouy]{1,2}/g);
  return m ? m.length : 1;
};

const SyllableCounter = () => {
  const [text, setText] = useState("");

  const data = useMemo(() => {
    const words: string[] = text.match(/[\p{L}\p{M}\p{N}_']+/gu) || [];
    const total = words.reduce((s: number, w: string) => s + syllables(w), 0);
    const breakdown = words.slice(0, 50).map((w: string) => ({ w, s: syllables(w) }));
    return { totalSyllables: total, words: words.length, avg: words.length ? (total / words.length).toFixed(2) : "0", breakdown };
  }, [text]);

  return (
    <ToolPageLayout title="Syllable Counter" description="Count syllables in words for poetry and writing" icon={Hash} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} placeholder="Type a poem, lyric, or any text..." />
        <div className="grid grid-cols-3 gap-3">
          <Card className="p-3"><div className="text-xs text-muted-foreground">Words</div><div className="text-2xl font-bold">{data.words}</div></Card>
          <Card className="p-3"><div className="text-xs text-muted-foreground">Total syllables</div><div className="text-2xl font-bold text-primary">{data.totalSyllables}</div></Card>
          <Card className="p-3"><div className="text-xs text-muted-foreground">Avg per word</div><div className="text-2xl font-bold">{data.avg}</div></Card>
        </div>
        {data.breakdown.length > 0 && (
          <div className="flex flex-wrap gap-2 p-4 border rounded-lg bg-muted/20">
            {data.breakdown.map((b, i) => (
              <span key={i} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-card text-sm border">
                <span className="font-mono">{b.w}</span><span className="text-xs text-primary font-bold">{b.s}</span>
              </span>
            ))}
          </div>
        )}
      </div>
      <FAQSection toolName="Syllable Counter" />
      <RelatedToolsGrid currentToolHref="/syllable-counter" />
    </ToolPageLayout>
  );
};
export default SyllableCounter;
