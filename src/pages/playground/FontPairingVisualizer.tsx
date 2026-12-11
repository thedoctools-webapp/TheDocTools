import { useState, useEffect, useMemo } from "react";
import { Type, Copy } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

const fonts = [
  "Playfair Display", "Merriweather", "Lora", "Fraunces", "DM Serif Display", "Inter", "Plus Jakarta Sans", "Outfit", "Syne", "Space Grotesk", "IBM Plex Mono", "Caveat", "Roboto", "Open Sans", "Montserrat", "Poppins", "Raleway", "Nunito", "Bebas Neue", "Oswald", "Source Sans 3", "Work Sans", "Manrope", "DM Sans", "Mulish", "Karla", "Cormorant Garamond", "EB Garamond", "Crimson Pro", "Source Serif 4", "Libre Baskerville", "Sora", "Archivo", "Rubik", "Quicksand", "Ubuntu", "Pacifico", "Dancing Script", "Lobster", "Anton",
];
const pairs = [["Playfair Display", "Inter"], ["DM Serif Display", "DM Sans"], ["Fraunces", "Outfit"], ["Space Grotesk", "Inter"], ["Bebas Neue", "Karla"], ["Lora", "Open Sans"]];

const loadFont = (name: string) => {
  const id = `gf-${name.replace(/\s+/g, "")}`;
  if (document.getElementById(id)) return;
  const link = document.createElement("link"); link.id = id; link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${name.replace(/\s+/g, "+")}:wght@300;400;500;600;700;800;900&display=swap`;
  document.head.appendChild(link);
};

const FontPairingVisualizer = () => {
  const [heading, setHeading] = useState("Playfair Display");
  const [body, setBody] = useState("Inter");
  const [hSize, setHSize] = useState(48);
  const [bSize, setBSize] = useState(16);
  const [hWeight, setHWeight] = useState(700);
  const [bWeight, setBWeight] = useState(400);

  useEffect(() => { loadFont(heading); loadFont(body); }, [heading, body]);

  const cssExport = useMemo(() => `@import url('https://fonts.googleapis.com/css2?family=${heading.replace(/\s+/g, "+")}:wght@${hWeight}&family=${body.replace(/\s+/g, "+")}:wght@${bWeight}&display=swap');\n\n:root {\n  --font-heading: '${heading}', serif;\n  --font-body: '${body}', sans-serif;\n}\n\nh1, h2, h3 { font-family: var(--font-heading); font-weight: ${hWeight}; }\nbody { font-family: var(--font-body); font-weight: ${bWeight}; }`, [heading, body, hWeight, bWeight]);

  return (
    <ToolPageLayout title="Font Pairing Visualizer" description="Pair Google Fonts and preview them in realistic layouts" icon={Type} colorClass="bg-role-productivity">
      <p role="note" className="mt-4 rounded-md border border-border bg-muted p-3 text-sm text-foreground">This tool loads the fonts you pick from Google Fonts, so your browser contacts Google while you use it. Nothing you type is sent.</p>
      <div className="grid lg:grid-cols-[320px_1fr] gap-6 py-6">
        <div className="space-y-4">
          <div>
            <Label className="text-xs">Heading</Label>
            <Select value={heading} onValueChange={setHeading}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent className="max-h-80">{fonts.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent></Select>
          </div>
          <div><Label className="text-xs">Heading size: {hSize}px</Label><Slider value={[hSize]} onValueChange={(v) => setHSize(v[0])} min={16} max={120} /></div>
          <div><Label className="text-xs">Heading weight: {hWeight}</Label><Slider value={[hWeight]} onValueChange={(v) => setHWeight(v[0])} min={300} max={900} step={100} /></div>
          <div>
            <Label className="text-xs">Body</Label>
            <Select value={body} onValueChange={setBody}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent className="max-h-80">{fonts.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent></Select>
          </div>
          <div><Label className="text-xs">Body size: {bSize}px</Label><Slider value={[bSize]} onValueChange={(v) => setBSize(v[0])} min={12} max={24} /></div>
          <div><Label className="text-xs">Body weight: {bWeight}</Label><Slider value={[bWeight]} onValueChange={(v) => setBWeight(v[0])} min={300} max={900} step={100} /></div>
          <div>
            <Label className="text-xs uppercase mb-2 block">Suggested Pairs</Label>
            <div className="space-y-1">{pairs.map(([h, b]) => <Button key={h} size="sm" variant="outline" className="w-full justify-start" onClick={() => { setHeading(h); setBody(b); }}>{h} + {b}</Button>)}</div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="border rounded-lg p-8 bg-card">
            <div style={{ fontFamily: heading, fontSize: hSize, fontWeight: hWeight, lineHeight: 1.1 }}>The Future of Design</div>
            <div style={{ fontFamily: body, fontSize: bSize * 1.25, fontWeight: bWeight, marginTop: 8, opacity: 0.7 }}>A subheading that complements the main title</div>
            <p style={{ fontFamily: body, fontSize: bSize, fontWeight: bWeight, lineHeight: 1.6, marginTop: 24 }}>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.</p>
            <blockquote style={{ fontFamily: heading, fontSize: bSize * 1.5, fontStyle: "italic", marginTop: 24, paddingLeft: 16, borderLeft: "3px solid hsl(var(--primary))" }}>"Typography is the craft of endowing human language with a durable visual form."</blockquote>
          </div>
          <div className="relative">
            <pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono whitespace-pre-wrap">{cssExport}</pre>
            <Button onClick={() => { navigator.clipboard.writeText(cssExport); toast.success("Copied"); }} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3" /></Button>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default FontPairingVisualizer;
