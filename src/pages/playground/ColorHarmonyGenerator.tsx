import { useState, useMemo } from "react";
import { Palette, Copy } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { hexToHsl, hslToHex } from "@/lib/colorUtils";
import { toast } from "sonner";

type Harmony = "complementary" | "splitComplementary" | "analogous" | "triadic" | "tetradic" | "square" | "monochromatic";

const generate = (hex: string, h: Harmony): string[] => {
  const { h: hue, s, l } = hexToHsl(hex);
  const r = (deg: number) => hslToHex((hue + deg + 360) % 360, s, l);
  switch (h) {
    case "complementary": return [hex, r(180)];
    case "splitComplementary": return [hex, r(150), r(210)];
    case "analogous": return [r(-60), r(-30), hex, r(30), r(60)];
    case "triadic": return [hex, r(120), r(240)];
    case "tetradic": return [hex, r(60), r(180), r(240)];
    case "square": return [hex, r(90), r(180), r(270)];
    case "monochromatic": return [hslToHex(hue, s, 90), hslToHex(hue, s, 75), hslToHex(hue, s, 60), hex, hslToHex(hue, s, 35), hslToHex(hue, s, 20)];
  }
};
const types: Harmony[] = ["complementary", "splitComplementary", "analogous", "triadic", "tetradic", "square", "monochromatic"];

const ColorHarmonyGenerator = () => {
  const [base, setBase] = useState("#5B8CFF");
  const [type, setType] = useState<Harmony>("complementary");
  const palette = useMemo(() => generate(base, type), [base, type]);
  const cssOut = `:root {\n${palette.map((c, i) => `  --color-${i + 1}: ${c};`).join("\n")}\n}`;

  return (
    <ToolPageLayout title="Color Harmony Generator" description="Generate harmonious color schemes from a base color" icon={Palette} colorClass="bg-role-productivity">
      <div className="space-y-6 py-6">
        <div className="flex items-end gap-3">
          <div className="flex-1 max-w-xs"><Label>Base</Label><Input value={base} onChange={(e) => setBase(e.target.value)} /></div>
          <Input type="color" value={base} onChange={(e) => setBase(e.target.value)} className="w-16 h-10" />
        </div>
        <div className="flex flex-wrap gap-2">{types.map((t) => <Button key={t} size="sm" variant={type === t ? "default" : "outline"} onClick={() => setType(t)}>{t}</Button>)}</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {palette.map((c, i) => (
            <button key={i} onClick={() => { navigator.clipboard.writeText(c); toast.success(`Copied ${c}`); }} className="rounded-lg overflow-hidden border">
              <div style={{ background: c, height: 100 }} />
              <div className="p-2 text-center"><div className="font-mono text-xs">{c}</div></div>
            </button>
          ))}
        </div>
        <div className="rounded-lg p-8" style={{ background: palette[0] }}>
          <div className="text-2xl font-bold" style={{ color: palette[palette.length - 1] }}>Mockup Preview</div>
          <div style={{ color: palette[Math.floor(palette.length / 2)], marginTop: 8 }}>Sample text using this palette</div>
          <button className="mt-4 px-4 py-2 rounded-md font-semibold" style={{ background: palette[1] || palette[0], color: palette[palette.length - 1] }}>Action Button</button>
        </div>
        <div className="relative"><pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono">{cssOut}</pre><Button onClick={() => { navigator.clipboard.writeText(cssOut); toast.success("Copied"); }} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3" /></Button></div>
      </div>
    </ToolPageLayout>
  );
};
export default ColorHarmonyGenerator;
