import { BarChart3 } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const KeywordDensityAnalyzer = () => (
  <DevToolLayout title="Keyword Density Analyzer" description="Analyze keyword frequency and density in text" icon={BarChart3} colorClass="bg-role-dev" href="/keyword-density-analyzer"
    inputLabel="Text Content" outputLabel="Keyword Analysis" inputPlaceholder="Paste your article or page content..." actionLabel="Analyze"
    process={(input) => {
      const words = input.toLowerCase().replace(/[^\p{L}\p{M}\p{N}_\s]/gu, "").split(/\s+/).filter(w => w.length > 2);
      const stopWords = new Set(["the","and","for","are","but","not","you","all","can","had","her","was","one","our","out","has","its","let","say","she","too","use","way","who","how","get"]);
      const freq: Record<string, number> = Object.create(null);
      words.forEach(w => { if (!stopWords.has(w)) freq[w] = (freq[w] || 0) + 1; });
      const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 30);
      const total = words.length;
      return `Total words: ${total}\n\nTop Keywords:\n` + sorted.map(([w, c]) => `${w}: ${c} (${((c / total) * 100).toFixed(1)}%)`).join("\n");
    }} showSizeStats />
);
export default KeywordDensityAnalyzer;
