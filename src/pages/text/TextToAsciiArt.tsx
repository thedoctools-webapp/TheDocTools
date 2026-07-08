import { Type } from "lucide-react";
import { useState, useMemo } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const FONTS: Record<string, Record<string, string[]>> = {
  block: {
    A: [" █████ ", "██   ██", "███████", "██   ██", "██   ██"],
    B: ["██████ ", "██   ██", "██████ ", "██   ██", "██████ "],
    C: [" ██████", "██     ", "██     ", "██     ", " ██████"],
    D: ["██████ ", "██   ██", "██   ██", "██   ██", "██████ "],
    E: ["███████", "██     ", "█████  ", "██     ", "███████"],
    F: ["███████", "██     ", "█████  ", "██     ", "██     "],
    G: [" ██████", "██     ", "██  ███", "██   ██", " ██████"],
    H: ["██   ██", "██   ██", "███████", "██   ██", "██   ██"],
    I: ["██", "██", "██", "██", "██"],
    J: ["     ██", "     ██", "     ██", "██   ██", " █████ "],
    K: ["██   ██", "██  ██ ", "█████  ", "██  ██ ", "██   ██"],
    L: ["██     ", "██     ", "██     ", "██     ", "███████"],
    M: ["███    ███", "████  ████", "██ ████ ██", "██  ██  ██", "██      ██"],
    N: ["███    ██", "████   ██", "██ ██  ██", "██  ██ ██", "██   ████"],
    O: [" ██████ ", "██    ██", "██    ██", "██    ██", " ██████ "],
    P: ["██████ ", "██   ██", "██████ ", "██     ", "██     "],
    Q: [" ██████ ", "██    ██", "██    ██", "██  ████", " ██████ "],
    R: ["██████ ", "██   ██", "██████ ", "██   ██", "██   ██"],
    S: [" ██████", "██     ", " █████ ", "     ██", "██████ "],
    T: ["████████", "   ██   ", "   ██   ", "   ██   ", "   ██   "],
    U: ["██   ██", "██   ██", "██   ██", "██   ██", " █████ "],
    V: ["██    ██", "██    ██", "██    ██", " ██  ██ ", "  ████  "],
    W: ["██     ██", "██     ██", "██  █  ██", "██ ███ ██", " ███ ███ "],
    X: ["██   ██", " ██ ██ ", "  ███  ", " ██ ██ ", "██   ██"],
    Y: ["██    ██", " ██  ██ ", "  ████  ", "   ██   ", "   ██   "],
    Z: ["███████", "    ██ ", "   ██  ", "  ██   ", "███████"],
    " ": ["    ", "    ", "    ", "    ", "    "],
    "0": [" █████ ", "██   ██", "██   ██", "██   ██", " █████ "],
    "1": [" ██", "███", " ██", " ██", "███"],
    "2": ["██████ ", "     ██", " █████ ", "██     ", "███████"],
    "3": ["██████ ", "     ██", " █████ ", "     ██", "██████ "],
    "4": ["██   ██", "██   ██", "███████", "     ██", "     ██"],
    "5": ["███████", "██     ", "██████ ", "     ██", "██████ "],
    "6": [" █████ ", "██     ", "██████ ", "██   ██", " █████ "],
    "7": ["███████", "    ██ ", "   ██  ", "  ██   ", " ██    "],
    "8": [" █████ ", "██   ██", " █████ ", "██   ██", " █████ "],
    "9": [" █████ ", "██   ██", " ██████", "     ██", " █████ "],
    "!": ["██", "██", "██", "  ", "██"],
    "?": ["██████ ", "     ██", "  ████ ", "       ", "  ██   "],
  },
};

const TextToAsciiArt = () => {
  const [text, setText] = useState("HELLO");
  const [font, setFont] = useState("block");

  const art = useMemo(() => {
    const fontMap = FONTS[font];
    const upper = text.toUpperCase();
    const lines = ["", "", "", "", ""];
    for (const ch of upper) {
      const glyph = fontMap[ch] || fontMap[" "];
      for (let i = 0; i < 5; i++) lines[i] += glyph[i] + "  ";
    }
    return lines.join("\n");
  }, [text, font]);

  const copy = () => { navigator.clipboard.writeText(art); toast.success("ASCII art copied!"); };

  return (
    <ToolPageLayout title="Text to ASCII Art" description="Convert text to large block ASCII art letters" icon={Type} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <div className="grid md:grid-cols-2 gap-3">
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your text..." className="text-lg h-12" maxLength={20} />
          <Select value={font} onValueChange={setFont}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="block">Block</SelectItem></SelectContent>
          </Select>
        </div>
        <Button variant="outline" size="sm" onClick={copy}>Copy ASCII</Button>
        <pre className="border rounded-lg p-4 overflow-auto bg-muted/30 text-xs leading-tight font-mono">{art}</pre>
      </div>
      <FAQSection toolName="Text to ASCII Art" />
      <RelatedToolsGrid currentToolHref="/text-to-ascii-art" />
    </ToolPageLayout>
  );
};
export default TextToAsciiArt;
