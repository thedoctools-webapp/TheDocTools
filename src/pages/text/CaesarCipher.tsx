import { KeyRound } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const shift = (s: string, n: number) => s.split("").map(c => {
  const code = c.charCodeAt(0);
  if (code >= 65 && code <= 90) return String.fromCharCode(((code - 65 + n) % 26 + 26) % 26 + 65);
  if (code >= 97 && code <= 122) return String.fromCharCode(((code - 97 + n) % 26 + 26) % 26 + 97);
  return c;
}).join("");

const CaesarCipher = () => {
  const [text, setText] = useState("");
  const [n, setN] = useState(13);

  const out = useMemo(() => shift(text, n), [text, n]);
  const copy = () => { navigator.clipboard.writeText(out); toast.success("Copied!"); };

  return (
    <ToolPageLayout title="Caesar Cipher / ROT13" description="Encrypt and decrypt text with classic Caesar shift cipher" icon={KeyRound} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} placeholder="Type text to encrypt or decrypt..." />
        <div>
          <label className="text-sm font-medium">Shift: {n} {n === 13 && "(ROT13)"}</label>
          <Slider value={[n]} onValueChange={(v) => setN(v[0])} min={-25} max={25} step={1} className="mt-2" />
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setN(13)} variant="outline" size="sm">ROT13</Button>
          <Button onClick={() => setN(-n)} variant="outline" size="sm">Reverse direction</Button>
          {out && <Button variant="outline" size="sm" onClick={copy}>Copy</Button>}
        </div>
        {out && <Textarea value={out} readOnly rows={6} className="font-mono text-sm" />}
      </div>
      <FAQSection toolName="Caesar Cipher" />
      <RelatedToolsGrid currentToolHref="/caesar-cipher" />
    </ToolPageLayout>
  );
};
export default CaesarCipher;
