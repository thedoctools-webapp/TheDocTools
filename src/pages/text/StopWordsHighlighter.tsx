import { Eye } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const STOP = new Set("a an the and or but if then so because of in on at to from by with for as is are was were be been being have has had do does did will would can could should may might must shall this that these those it its i you he she we they them us our your his her their what which who not no yes very just".split(" "));

const StopWordsHighlighter = () => {
  const [text, setText] = useState("");

  const { html, stats } = useMemo(() => {
    let stop = 0, total = 0;
    const out = text.replace(/(\s*)([a-zA-Z']+)(\s*)/g, (_, pre, word, post) => {
      total++;
      if (STOP.has(word.toLowerCase())) {
        stop++;
        return `${pre}<mark class="bg-yellow-300/40 dark:bg-yellow-500/30 rounded px-0.5">${word}</mark>${post}`;
      }
      return `${pre}${word}${post}`;
    });
    return { html: out, stats: { stop, total, ratio: total ? (stop / total) * 100 : 0 } };
  }, [text]);

  return (
    <ToolPageLayout title="Stop Words Highlighter" description="Highlight common stop words to spot writing fluff" icon={Eye} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} placeholder="Paste your writing..." />
        {text && (
          <>
            <div className="flex gap-4 text-sm">
              <span><strong>{stats.stop}</strong> stop words</span>
              <span><strong>{stats.total}</strong> total</span>
              <span><strong>{stats.ratio.toFixed(1)}%</strong> ratio</span>
            </div>
            <div className="border rounded-lg p-4 bg-muted/20 leading-relaxed whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: html }} />
          </>
        )}
      </div>
      <FAQSection toolName="Stop Words Highlighter" />
      <RelatedToolsGrid currentToolHref="/stop-words-highlighter" />
    </ToolPageLayout>
  );
};
export default StopWordsHighlighter;
