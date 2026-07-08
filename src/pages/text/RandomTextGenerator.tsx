import { Shuffle } from "lucide-react";
import { useState } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const WORDS = "the quick brown fox jumps over lazy dog every good boy deserves fudge a journey of thousand miles begins with single step time and tide wait for no man fortune favors the bold knowledge is power practice makes perfect actions speak louder than words better late than never beauty is in the eye of the beholder cleanliness is next to godliness curiosity killed cat".split(" ");
const SYMBOLS = "!@#$%^&*()_+-=[]{}|;:,.<>?";
const ALPHA = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";

const RandomTextGenerator = () => {
  const [type, setType] = useState("words");
  const [count, setCount] = useState(50);
  const [output, setOutput] = useState("");

  const generate = () => {
    let out = "";
    if (type === "words") {
      const arr = Array.from({ length: count }, () => WORDS[Math.floor(Math.random() * WORDS.length)]);
      out = arr.join(" ").replace(/^./, c => c.toUpperCase()) + ".";
    } else if (type === "sentences") {
      const sents = Array.from({ length: count }, () => {
        const len = 6 + Math.floor(Math.random() * 14);
        const w = Array.from({ length: len }, () => WORDS[Math.floor(Math.random() * WORDS.length)]);
        return w.join(" ").replace(/^./, c => c.toUpperCase()) + ".";
      });
      out = sents.join(" ");
    } else if (type === "alpha") {
      out = Array.from({ length: count }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join("");
    } else if (type === "alphanumeric") {
      const pool = ALPHA + DIGITS;
      out = Array.from({ length: count }, () => pool[Math.floor(Math.random() * pool.length)]).join("");
    } else if (type === "symbols") {
      const pool = ALPHA + DIGITS + SYMBOLS;
      out = Array.from({ length: count }, () => pool[Math.floor(Math.random() * pool.length)]).join("");
    }
    setOutput(out);
  };

  const copy = () => { navigator.clipboard.writeText(output); toast.success("Copied!"); };

  return (
    <ToolPageLayout title="Random Text Generator" description="Generate random words, sentences, or character strings" icon={Shuffle} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium mb-1 block">Type</label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="words">Words</SelectItem>
                <SelectItem value="sentences">Sentences</SelectItem>
                <SelectItem value="alpha">Random letters</SelectItem>
                <SelectItem value="alphanumeric">Alphanumeric</SelectItem>
                <SelectItem value="symbols">Letters + digits + symbols</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Count: {count}</label>
            <Slider value={[count]} onValueChange={(v) => setCount(v[0])} min={1} max={500} step={1} className="mt-2" />
          </div>
        </div>
        <div className="flex gap-2"><Button onClick={generate}>Generate</Button>{output && <Button variant="outline" onClick={copy}>Copy</Button>}</div>
        {output && <Textarea value={output} readOnly rows={10} className="font-mono text-sm" />}
      </div>
      <FAQSection toolName="Random Text Generator" />
      <RelatedToolsGrid currentToolHref="/random-text-generator" />
    </ToolPageLayout>
  );
};
export default RandomTextGenerator;
