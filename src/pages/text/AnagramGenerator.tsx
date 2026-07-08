import { Shuffle } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const shuffleStr = (s: string) => {
  const a = s.split("");
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.join("");
};

const AnagramGenerator = () => {
  const [word, setWord] = useState("");
  const [count, setCount] = useState(20);
  const [seed, setSeed] = useState(0);

  const anagrams = useMemo(() => {
    void seed;
    if (!word.trim()) return [];
    const clean = word.replace(/\s+/g, "");
    const set = new Set<string>();
    let attempts = 0;
    while (set.size < count && attempts < count * 50) {
      const a = shuffleStr(clean);
      if (a !== clean) set.add(a);
      attempts++;
    }
    return Array.from(set);
  }, [word, count, seed]);

  const copy = (s: string) => { navigator.clipboard.writeText(s); toast.success("Copied!"); };

  return (
    <ToolPageLayout title="Anagram Generator" description="Generate anagram permutations of any word or phrase" icon={Shuffle} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <Input value={word} onChange={(e) => setWord(e.target.value)} placeholder="Try: listen" className="text-lg h-14" />
        <div>
          <label className="text-sm font-medium">Number of anagrams: {count}</label>
          <Slider value={[count]} onValueChange={(v) => setCount(v[0])} min={5} max={100} step={5} className="mt-2" />
        </div>
        <Button onClick={() => setSeed(s => s + 1)} variant="outline" disabled={!word.trim()}>Regenerate</Button>
        {anagrams.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {anagrams.map((a, i) => (
              <Badge key={i} variant="outline" className="cursor-pointer hover:bg-accent text-base py-1.5 px-3 font-mono" onClick={() => copy(a)}>{a}</Badge>
            ))}
          </div>
        )}
      </div>
      <FAQSection toolName="Anagram Generator" />
      <RelatedToolsGrid currentToolHref="/anagram-generator" />
    </ToolPageLayout>
  );
};
export default AnagramGenerator;
