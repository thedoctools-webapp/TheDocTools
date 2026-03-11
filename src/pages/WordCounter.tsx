import { useState, useMemo } from "react";
import { AlignLeft } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { Textarea } from "@/components/ui/textarea";

const WordCounter = () => {
  const [text, setText] = useState("");

  const stats = useMemo(() => {
    const trimmed = text.trim();
    const characters = text.length;
    const charactersNoSpaces = text.replace(/\s/g, "").length;
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const sentences = trimmed ? (trimmed.match(/[.!?]+/g) || []).length || (trimmed.length > 0 ? 1 : 0) : 0;
    const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter(Boolean).length : 0;
    const readingTime = Math.ceil(words / 200);
    const speakingTime = Math.ceil(words / 130);
    return { characters, charactersNoSpaces, words, sentences, paragraphs, readingTime, speakingTime };
  }, [text]);

  const statItems = [
    { label: "Words", value: stats.words },
    { label: "Characters", value: stats.characters },
    { label: "Characters (no spaces)", value: stats.charactersNoSpaces },
    { label: "Sentences", value: stats.sentences },
    { label: "Paragraphs", value: stats.paragraphs },
    { label: "Reading time", value: `${stats.readingTime} min` },
    { label: "Speaking time", value: `${stats.speakingTime} min` },
  ];

  return (
    <ToolPageLayout title="Word Counter" description="Count words, characters, sentences and paragraphs" icon={AlignLeft} colorClass="bg-tool-word-count">
      <div className="space-y-6 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste your text here..." rows={10} className="text-sm" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {statItems.map((item) => (
            <div key={item.label} className="rounded-lg border bg-card p-3 text-center">
              <div className="text-2xl font-bold text-foreground">{item.value}</div>
              <div className="text-xs text-muted-foreground">{item.label}</div>
            </div>
          ))}
        </div>
      </div>
      <FAQSection toolName="Word Counter" />
      <RelatedToolsGrid currentToolHref="/word-counter" />
    </ToolPageLayout>
  );
};

export default WordCounter;
