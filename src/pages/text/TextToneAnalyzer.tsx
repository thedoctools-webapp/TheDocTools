import { Sparkles } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const POSITIVE = new Set("good great excellent amazing wonderful fantastic brilliant love loved enjoy happy delighted pleased awesome perfect best beautiful nice helpful kind thank thanks thrilled excited".split(" "));
const NEGATIVE = new Set("bad terrible awful horrible hate hated dislike sad angry mad upset disappointed worst poor ugly mean wrong fail failed broken useless annoyed frustrated".split(" "));
const FORMAL = new Set("therefore however furthermore moreover hence thus consequently regarding pursuant accordingly subsequently nevertheless notwithstanding".split(" "));
const CASUAL = new Set("yeah yep nope hey hi cool wanna gonna kinda sorta yo dude bro lol omg btw asap fyi tbh".split(" "));

const TextToneAnalyzer = () => {
  const [text, setText] = useState("");

  const data = useMemo(() => {
    if (!text.trim()) return null;
    const words = text.toLowerCase().match(/[a-z']+/g) || [];
    let pos = 0, neg = 0, form = 0, cas = 0;
    for (const w of words) {
      if (POSITIVE.has(w)) pos++;
      if (NEGATIVE.has(w)) neg++;
      if (FORMAL.has(w)) form++;
      if (CASUAL.has(w)) cas++;
    }
    const exclamations = (text.match(/!/g) || []).length;
    const questions = (text.match(/\?/g) || []).length;
    const sentiment = pos - neg;
    const sentimentLabel = sentiment > 2 ? "Positive" : sentiment < -2 ? "Negative" : "Neutral";
    const formality = form > cas ? "Formal" : cas > form ? "Casual" : "Mixed";
    const emotion = exclamations > 2 ? "Emotional" : questions > 2 ? "Inquisitive" : "Calm";
    return { pos, neg, form, cas, exclamations, questions, sentiment, sentimentLabel, formality, emotion };
  }, [text]);

  return (
    <ToolPageLayout title="Text Tone Analyzer" description="Detect sentiment, formality, and emotional tone" icon={Sparkles} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} placeholder="Paste an email, comment, or message..." />
        {data && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <Card className="p-4 text-center"><div className="text-xs text-muted-foreground">Sentiment</div><div className={`text-xl font-bold ${data.sentiment > 0 ? "text-success" : data.sentiment < 0 ? "text-danger" : ""}`}>{data.sentimentLabel}</div></Card>
              <Card className="p-4 text-center"><div className="text-xs text-muted-foreground">Formality</div><div className="text-xl font-bold">{data.formality}</div></Card>
              <Card className="p-4 text-center"><div className="text-xs text-muted-foreground">Tone</div><div className="text-xl font-bold">{data.emotion}</div></Card>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <div className="p-2 rounded bg-success-subtle text-success">Positive: <strong>{data.pos}</strong></div>
              <div className="p-2 rounded bg-danger-subtle text-danger">Negative: <strong>{data.neg}</strong></div>
              <div className="p-2 rounded bg-info-subtle text-info">Formal: <strong>{data.form}</strong></div>
              <div className="p-2 rounded bg-warning-subtle text-warning">Casual: <strong>{data.cas}</strong></div>
            </div>
          </>
        )}
      </div>
      <FAQSection toolName="Text Tone Analyzer" />
      <RelatedToolsGrid currentToolHref="/text-tone-analyzer" />
    </ToolPageLayout>
  );
};
export default TextToneAnalyzer;
