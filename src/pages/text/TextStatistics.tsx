import { BarChart3 } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const TextStatistics = () => {
  const [text, setText] = useState("");

  const s = useMemo(() => {
    const chars = text.length;
    const charsNoSpace = text.replace(/\s/g, "").length;
    const words = (text.match(/[\p{L}\p{M}\p{N}_']+/gu) || []).length;
    const sentences = text.split(/[.!?]+/).filter(x => x.trim()).length;
    const paragraphs = text.split(/\n\s*\n/).filter(x => x.trim()).length;
    const lines = text.split("\n").length;
    const lettersOnly = text.replace(/[^\p{L}]/gu, "").length;
    const digits = (text.match(/\d/g) || []).length;
    const uppercase = (text.match(/\p{Lu}/gu) || []).length;
    const lowercase = (text.match(/\p{Ll}/gu) || []).length;
    const punct = (text.match(/[.,!?;:'"()\-—]/g) || []).length;
    const spaces = (text.match(/ /g) || []).length;
    const avgWordLen = words ? lettersOnly / words : 0;
    const wordsArr: string[] = text.match(/[\p{L}\p{M}\p{N}_']+/gu) || [];
    const longestWord = wordsArr.reduce((a: string, b: string) => b.length > a.length ? b : a, "");
    return { chars, charsNoSpace, words, sentences, paragraphs, lines, digits, uppercase, lowercase, punct, spaces, avgWordLen, longestWord };
  }, [text]);

  const Stat = ({ label, value }: { label: string; value: string | number }) => (
    <Card className="p-3"><div className="text-xs text-muted-foreground">{label}</div><div className="text-xl font-bold tabular-nums">{value}</div></Card>
  );

  return (
    <ToolPageLayout title="Text Statistics" description="Comprehensive text statistics and character analysis" icon={BarChart3} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} placeholder="Paste any text..." />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Characters" value={s.chars.toLocaleString()} />
          <Stat label="No spaces" value={s.charsNoSpace.toLocaleString()} />
          <Stat label="Words" value={s.words.toLocaleString()} />
          <Stat label="Sentences" value={s.sentences} />
          <Stat label="Paragraphs" value={s.paragraphs} />
          <Stat label="Lines" value={s.lines} />
          <Stat label="Uppercase" value={s.uppercase} />
          <Stat label="Lowercase" value={s.lowercase} />
          <Stat label="Digits" value={s.digits} />
          <Stat label="Punctuation" value={s.punct} />
          <Stat label="Spaces" value={s.spaces} />
          <Stat label="Avg word length" value={s.avgWordLen.toFixed(1)} />
        </div>
        {s.longestWord && (
          <div className="p-3 border rounded-lg"><span className="text-sm text-muted-foreground">Longest word: </span><span className="font-mono font-bold">{s.longestWord}</span> <span className="text-xs text-muted-foreground">({s.longestWord.length} chars)</span></div>
        )}
      </div>
      <FAQSection toolName="Text Statistics" />
      <RelatedToolsGrid currentToolHref="/text-statistics" />
    </ToolPageLayout>
  );
};
export default TextStatistics;
