import { useState, useMemo } from "react";
import { Code } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const RegexTester = () => {
  const [pattern, setPattern] = useState("");
  const [flags, setFlags] = useState("g");
  const [text, setText] = useState("");

  const result = useMemo(() => {
    if (!pattern || !text) return { matches: [], error: "" };
    try {
      const regex = new RegExp(pattern, flags);
      const matches: { match: string; index: number; groups?: RegExpMatchArray }[] = [];
      let m;
      if (flags.includes("g")) {
        while ((m = regex.exec(text)) !== null) {
          matches.push({ match: m[0], index: m.index });
          if (!m[0]) regex.lastIndex++;
        }
      } else {
        m = regex.exec(text);
        if (m) matches.push({ match: m[0], index: m.index });
      }
      return { matches, error: "" };
    } catch (e: any) {
      return { matches: [], error: e.message };
    }
  }, [pattern, flags, text]);

  return (
    <ToolPageLayout title="Regex Tester" description="Test regular expressions with live matching" icon={Code} colorClass="bg-tool-dev-web">
      <div className="space-y-4 py-6">
        <div className="flex gap-2">
          <Input value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="Enter regex pattern..." className="font-mono text-sm flex-1" />
          <Input value={flags} onChange={(e) => setFlags(e.target.value)} placeholder="Flags" className="font-mono text-sm w-20" />
        </div>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Enter test string..." rows={6} className="font-mono text-sm" />
        {result.error && <div className="text-sm text-destructive">{result.error}</div>}
        {result.matches.length > 0 && (
          <div className="rounded-lg border p-4 space-y-1">
            <div className="text-sm font-medium text-foreground">{result.matches.length} match(es) found</div>
            {result.matches.map((m, i) => (
              <div key={i} className="font-mono text-xs text-muted-foreground">
                <span className="text-foreground bg-primary/10 px-1 rounded">{m.match}</span> at index {m.index}
              </div>
            ))}
          </div>
        )}
        {pattern && text && result.matches.length === 0 && !result.error && (
          <div className="text-sm text-muted-foreground">No matches found.</div>
        )}
      </div>
      <HowToUseSection steps={["Enter a regex pattern", "Set flags (g, i, m, etc.)", "Enter test text", "See matches highlighted in real-time"]} />
      <FAQSection toolName="Regex Tester" />
      <RelatedToolsGrid currentToolHref="/regex-tester" />
    </ToolPageLayout>
  );
};

export default RegexTester;
