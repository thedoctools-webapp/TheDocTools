import { GitCompare } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

// Words of every language, so non-English texts are compared instead of both looking empty.
const WORDS = /[\p{L}\p{M}\p{N}']+/gu;
const tokenize = (s: string) => new Set(s.toLowerCase().match(WORDS) || []);
const jaccard = (a: Set<string>, b: Set<string>) => {
  if (!a.size && !b.size) return 1;
  const inter = new Set([...a].filter(x => b.has(x)));
  const uni = new Set([...a, ...b]);
  return inter.size / uni.size;
};
const cosine = (a: string, b: string) => {
  const wa = (a.toLowerCase().match(WORDS) || []);
  const wb = (b.toLowerCase().match(WORDS) || []);
  const fa: Record<string, number> = Object.create(null), fb: Record<string, number> = Object.create(null);
  for (const w of wa) fa[w] = (fa[w] || 0) + 1;
  for (const w of wb) fb[w] = (fb[w] || 0) + 1;
  const keys = new Set([...Object.keys(fa), ...Object.keys(fb)]);
  let dot = 0, ma = 0, mb = 0;
  for (const k of keys) { const x = fa[k] || 0, y = fb[k] || 0; dot += x * y; ma += x * x; mb += y * y; }
  return ma && mb ? dot / Math.sqrt(ma * mb) : 0;
};
const levenshtein = (a: string, b: string) => {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  const d = Array(n + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = d[0]; d[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = d[j];
      d[j] = a[i - 1] === b[j - 1] ? prev : Math.min(prev, d[j], d[j - 1]) + 1;
      prev = tmp;
    }
  }
  return d[n];
};

const TextSimilarityChecker = () => {
  const [a, setA] = useState("");
  const [b, setB] = useState("");

  const sim = useMemo(() => {
    if (!a || !b) return null;
    const sa = tokenize(a), sb = tokenize(b);
    const j = jaccard(sa, sb);
    const c = cosine(a, b);
    const lev = levenshtein(a, b);
    const maxLen = Math.max(a.length, b.length);
    const levSim = maxLen ? 1 - lev / maxLen : 1;
    return { jaccard: j, cosine: c, levSim, lev };
  }, [a, b]);

  const Bar = ({ label, value, hint }: { label: string; value: number; hint: string }) => (
    <div>
      <div className="flex justify-between text-sm mb-1"><span className="font-medium">{label}</span><span className="tabular-nums font-mono">{(value * 100).toFixed(1)}%</span></div>
      <div className="h-2 bg-muted rounded overflow-hidden"><div className="h-full bg-primary transition-all" style={{ width: `${value * 100}%` }} /></div>
      <div className="text-xs text-muted-foreground mt-0.5">{hint}</div>
    </div>
  );

  return (
    <ToolPageLayout title="Text Similarity Checker" description="Compare two texts using Jaccard, Cosine, and Levenshtein metrics" icon={GitCompare} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <div className="grid md:grid-cols-2 gap-3">
          <div><label className="text-sm font-medium mb-1 block">Text A</label><Textarea value={a} onChange={(e) => setA(e.target.value)} rows={6} placeholder="First text..." /></div>
          <div><label className="text-sm font-medium mb-1 block">Text B</label><Textarea value={b} onChange={(e) => setB(e.target.value)} rows={6} placeholder="Second text..." /></div>
        </div>
        {sim && (
          <div className="space-y-4 p-4 border rounded-lg bg-muted/30">
            <Bar label="Jaccard similarity" value={sim.jaccard} hint="Word overlap (sets)" />
            <Bar label="Cosine similarity" value={sim.cosine} hint="Term frequency vectors" />
            <Bar label="Levenshtein similarity" value={sim.levSim} hint={`Edit distance: ${sim.lev} chars`} />
          </div>
        )}
      </div>
      <FAQSection toolName="Text Similarity Checker" />
      <RelatedToolsGrid currentToolHref="/text-similarity-checker" />
    </ToolPageLayout>
  );
};
export default TextSimilarityChecker;
