import { Clock } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Card } from "@/components/ui/card";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const ReadingTimeCalculator = () => {
  const [text, setText] = useState("");
  const [wpm, setWpm] = useState(225);

  const stats = useMemo(() => {
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const chars = text.length;
    const sentences = text.split(/[.!?]+/).filter(s => s.trim()).length;
    const minutes = words / wpm;
    const speakMinutes = words / 130;
    return { words, chars, sentences, minutes, speakMinutes };
  }, [text, wpm]);

  const fmt = (m: number) => {
    if (m < 1) return `${Math.ceil(m * 60)} sec`;
    const min = Math.floor(m);
    const sec = Math.round((m - min) * 60);
    return sec ? `${min} min ${sec} sec` : `${min} min`;
  };

  return (
    <ToolPageLayout title="Reading Time Calculator" description="Estimate reading and speaking time for any text" icon={Clock} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste your article or text here..." rows={10} />
        <div>
          <label className="text-sm font-medium">Reading speed: {wpm} WPM</label>
          <Slider value={[wpm]} onValueChange={(v) => setWpm(v[0])} min={100} max={400} step={5} className="mt-2" />
          <div className="text-xs text-muted-foreground mt-1">Avg adult: 225 WPM | Skim: 350 | Slow: 150</div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="p-4"><div className="text-xs text-muted-foreground">Words</div><div className="text-2xl font-bold">{stats.words.toLocaleString()}</div></Card>
          <Card className="p-4"><div className="text-xs text-muted-foreground">Sentences</div><div className="text-2xl font-bold">{stats.sentences}</div></Card>
          <Card className="p-4"><div className="text-xs text-muted-foreground">Read time</div><div className="text-2xl font-bold text-primary">{fmt(stats.minutes)}</div></Card>
          <Card className="p-4"><div className="text-xs text-muted-foreground">Speak time</div><div className="text-2xl font-bold">{fmt(stats.speakMinutes)}</div></Card>
        </div>
      </div>
      <FAQSection toolName="Reading Time Calculator" />
      <RelatedToolsGrid currentToolHref="/reading-time-calculator" />
    </ToolPageLayout>
  );
};
export default ReadingTimeCalculator;
