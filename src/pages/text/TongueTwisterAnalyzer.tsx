import { Mic } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const HARD = ["sh", "th", "ch", "str", "spl", "scr", "spr", "tw", "thr"];

const TongueTwisterAnalyzer = () => {
  const [text, setText] = useState("She sells seashells by the seashore");

  const data = useMemo(() => {
    if (!text.trim()) return null;
    const words = text.toLowerCase().match(/[a-z]+/g) || [];
    const firstLetters: Record<string, number> = {};
    for (const w of words) firstLetters[w[0]] = (firstLetters[w[0]] || 0) + 1;
    const alliteration = Math.max(...Object.values(firstLetters), 0);
    let clusters = 0;
    for (const w of words) for (const h of HARD) if (w.includes(h)) clusters++;
    const repeatedSounds = words.filter((w, i) => i > 0 && w.slice(0, 2) === words[i - 1].slice(0, 2)).length;
    const score = Math.min(100, Math.round((alliteration * 8 + clusters * 5 + repeatedSounds * 10)));
    const label = score >= 70 ? "Very hard" : score >= 50 ? "Hard" : score >= 30 ? "Medium" : "Easy";
    return { alliteration, clusters, repeatedSounds, score, label, words: words.length };
  }, [text]);

  return (
    <ToolPageLayout title="Tongue Twister Analyzer" description="Score how challenging a phrase is to pronounce" icon={Mic} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="Type a tongue twister..." />
        {data && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Card className="p-3"><div className="text-xs text-muted-foreground">Difficulty</div><div className="text-2xl font-bold text-primary">{data.score}/100</div><div className="text-xs">{data.label}</div></Card>
              <Card className="p-3"><div className="text-xs text-muted-foreground">Top alliteration</div><div className="text-2xl font-bold">{data.alliteration}</div></Card>
              <Card className="p-3"><div className="text-xs text-muted-foreground">Hard clusters</div><div className="text-2xl font-bold">{data.clusters}</div></Card>
              <Card className="p-3"><div className="text-xs text-muted-foreground">Repeated starts</div><div className="text-2xl font-bold">{data.repeatedSounds}</div></Card>
            </div>
            <div className="h-3 bg-muted rounded overflow-hidden">
              <div className={`h-full transition-all ${data.score >= 70 ? "bg-red-500" : data.score >= 50 ? "bg-orange-500" : data.score >= 30 ? "bg-yellow-500" : "bg-green-500"}`} style={{ width: `${data.score}%` }} />
            </div>
          </>
        )}
      </div>
      <FAQSection toolName="Tongue Twister Analyzer" />
      <RelatedToolsGrid currentToolHref="/tongue-twister-analyzer" />
    </ToolPageLayout>
  );
};
export default TongueTwisterAnalyzer;
