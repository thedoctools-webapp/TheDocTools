import { BarChart3 } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const WordFrequencyAnalyzer = () => {
  const [text, setText] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [includeNumbers, setIncludeNumbers] = useState(false);

  const data = useMemo(() => {
    const re = includeNumbers ? /[\p{L}\p{M}\p{N}_']+/gu : /[\p{L}\p{M}']+/gu;
    const src = caseSensitive ? text : text.toLowerCase();
    const words = src.match(re) || [];
    const freq: Record<string, number> = {};
    for (const w of words) freq[w] = (freq[w] || 0) + 1;
    const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]);
    return { sorted, total: words.length, unique: sorted.length };
  }, [text, caseSensitive, includeNumbers]);

  const exportCsv = () => {
    const csv = "Word,Count,Frequency\n" + data.sorted.map(([w, c]) => `"${w}",${c},${((c / data.total) * 100).toFixed(2)}%`).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "word-frequency.csv"; a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported");
  };

  const max = data.sorted[0]?.[1] || 1;

  return (
    <ToolPageLayout title="Word Frequency Analyzer" description="Analyze word frequency distribution in any text" icon={BarChart3} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste text to analyze..." rows={8} />
        <div className="flex flex-wrap gap-4">
          <div className="flex items-center gap-2"><Switch id="cs" checked={caseSensitive} onCheckedChange={setCaseSensitive} /><Label htmlFor="cs">Case sensitive</Label></div>
          <div className="flex items-center gap-2"><Switch id="num" checked={includeNumbers} onCheckedChange={setIncludeNumbers} /><Label htmlFor="num">Include numbers</Label></div>
        </div>
        {data.sorted.length > 0 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-muted/40"><div className="text-xs text-muted-foreground">Total words</div><div className="text-xl font-bold">{data.total.toLocaleString()}</div></div>
              <div className="p-3 rounded-lg bg-muted/40"><div className="text-xs text-muted-foreground">Unique words</div><div className="text-xl font-bold">{data.unique.toLocaleString()}</div></div>
            </div>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Frequency distribution</h3>
              <Button size="sm" variant="outline" onClick={exportCsv}>Export CSV</Button>
            </div>
            <div className="max-h-[500px] overflow-auto border rounded-lg p-3 space-y-1.5">
              {data.sorted.slice(0, 100).map(([w, c]) => (
                <div key={w} className="flex items-center gap-3 text-sm">
                  <span className="w-32 truncate font-mono text-xs">{w}</span>
                  <div className="flex-1 h-1.5 bg-muted rounded overflow-hidden">
                    <div className="h-full bg-primary" style={{ width: `${(c / max) * 100}%` }} />
                  </div>
                  <span className="tabular-nums w-12 text-right">{c}</span>
                  <span className="text-xs text-muted-foreground tabular-nums w-14 text-right">{((c / data.total) * 100).toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <FAQSection toolName="Word Frequency Analyzer" />
      <RelatedToolsGrid currentToolHref="/word-frequency-analyzer" />
    </ToolPageLayout>
  );
};
export default WordFrequencyAnalyzer;
