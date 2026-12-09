import { Ruler } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const countSyllables = (word: string) => {
  word = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!word) return 0;
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const m = word.match(/[aeiouy]{1,2}/g);
  return m ? m.length : 1;
};

const SentenceComplexity = () => {
  const [text, setText] = useState("");

  const data = useMemo(() => {
    if (!text.trim()) return null;
    const sentences = text.split(/[.!?]+/).map(s => s.trim()).filter(Boolean);
    const words: string[] = text.match(/[\p{L}\p{M}\p{N}_']+/gu) || [];
    const syllables = words.reduce((s: number, w: string) => s + countSyllables(w), 0);
    const wpsList: number[] = sentences.map((s: string) => (s.match(/[\p{L}\p{M}\p{N}_']+/gu) || []).length);
    const avgWps = wpsList.reduce((a: number, b: number) => a + b, 0) / (wpsList.length || 1);
    const flesch = sentences.length && words.length ? 206.835 - 1.015 * (words.length / sentences.length) - 84.6 * (syllables / words.length) : 0;
    const grade = sentences.length && words.length ? 0.39 * (words.length / sentences.length) + 11.8 * (syllables / words.length) - 15.59 : 0;
    const complex = sentences.map((s, i) => ({ s, len: wpsList[i] })).sort((a, b) => b.len - a.len).slice(0, 5);
    return { sentences: sentences.length, words: words.length, avgWps, flesch, grade, complex };
  }, [text]);

  const fleschLabel = (f: number) => f >= 90 ? "Very easy" : f >= 70 ? "Easy" : f >= 60 ? "Standard" : f >= 50 ? "Fairly difficult" : f >= 30 ? "Difficult" : "Very difficult";

  return (
    <ToolPageLayout title="Sentence Complexity Analyzer" description="Flesch readability, grade level, and complex sentence detection" icon={Ruler} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} placeholder="Paste paragraphs to analyze..." />
        {data && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Card className="p-3"><div className="text-xs text-muted-foreground">Sentences</div><div className="text-xl font-bold">{data.sentences}</div></Card>
              <Card className="p-3"><div className="text-xs text-muted-foreground">Avg words/sentence</div><div className="text-xl font-bold">{data.avgWps.toFixed(1)}</div></Card>
              <Card className="p-3"><div className="text-xs text-muted-foreground">Flesch score</div><div className="text-xl font-bold">{data.flesch.toFixed(0)}</div><div className="text-xs">{fleschLabel(data.flesch)}</div></Card>
              <Card className="p-3"><div className="text-xs text-muted-foreground">Grade level</div><div className="text-xl font-bold">{Math.max(0, data.grade).toFixed(1)}</div></Card>
            </div>
            {data.complex.length > 0 && (
              <div>
                <h3 className="font-semibold mb-2">Most complex sentences</h3>
                <div className="space-y-2">
                  {data.complex.map((c, i) => (
                    <div key={i} className="p-3 border rounded-lg flex gap-3 items-start">
                      <Badge variant="secondary">{c.len} words</Badge>
                      <p className="text-sm flex-1">{c.s}.</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
      <FAQSection toolName="Sentence Complexity Analyzer" />
      <RelatedToolsGrid currentToolHref="/sentence-complexity" />
    </ToolPageLayout>
  );
};
export default SentenceComplexity;
