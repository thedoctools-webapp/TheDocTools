import { useState } from "react";
import { Hash } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const RandomStringGenerator = () => {
  const [length, setLength] = useState(32);
  const [count, setCount] = useState(5);
  const [charset, setCharset] = useState("alphanumeric");
  const [output, setOutput] = useState("");

  const charsets: Record<string, string> = {
    alphanumeric: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",
    hex: "0123456789abcdef",
    alpha: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz",
    numeric: "0123456789",
  };

  const generate = () => {
    const chars = charsets[charset];
    const arr = new Uint32Array(length * count);
    crypto.getRandomValues(arr);
    const strings: string[] = [];
    for (let i = 0; i < count; i++) {
      let s = "";
      for (let j = 0; j < length; j++) s += chars[arr[i * length + j] % chars.length];
      strings.push(s);
    }
    setOutput(strings.join("\n"));
    toast.success("Strings generated!");
  };

  return (
    <ToolPageLayout title="Random String Generator" description="Generate cryptographically random strings" icon={Hash} colorClass="bg-tool-dev-web">
      <div className="space-y-4 py-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Length</label>
            <Input type="number" value={length} onChange={(e) => setLength(Math.max(1, Number(e.target.value)))} min={1} />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Count</label>
            <Input type="number" value={count} onChange={(e) => setCount(Math.max(1, Math.min(100, Number(e.target.value))))} min={1} max={100} />
          </div>
          <div className="col-span-2">
            <label className="text-xs font-medium text-muted-foreground">Charset</label>
            <select value={charset} onChange={(e) => setCharset(e.target.value)} className="w-full rounded-md border bg-background px-3 py-2 text-sm">
              <option value="alphanumeric">Alphanumeric</option>
              <option value="hex">Hexadecimal</option>
              <option value="alpha">Alphabetic</option>
              <option value="numeric">Numeric</option>
            </select>
          </div>
        </div>
        <Button onClick={generate} className="w-full">Generate Strings</Button>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={Math.min(count, 10)} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy All</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Set length, count, and charset", "Click Generate Strings", "Copy the results"]} />
      <FAQSection toolName="Random String Generator" />
      <RelatedToolsGrid currentToolHref="/random-string-generator" />
    </ToolPageLayout>
  );
};

export default RandomStringGenerator;
