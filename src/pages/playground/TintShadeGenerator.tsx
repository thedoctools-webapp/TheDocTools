import { useState, useMemo } from "react";
import { Palette, Copy } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mix, contrastRatio } from "@/lib/colorUtils";
import { toast } from "sonner";

const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

const TintShadeGenerator = () => {
  const [base, setBase] = useState("#5B8CFF");
  const palette = useMemo(() => steps.map((s) => {
    if (s === 500) return { step: s, hex: base };
    if (s < 500) return { step: s, hex: mix(base, { r: 255, g: 255, b: 255 }, (500 - s) / 450) };
    return { step: s, hex: mix(base, { r: 0, g: 0, b: 0 }, (s - 500) / 450) };
  }), [base]);

  const tailwindExport = `{\n${palette.map(p => `  '${p.step}': '${p.hex}'`).join(",\n")}\n}`;
  const cssExport = `:root {\n${palette.map(p => `  --color-${p.step}: ${p.hex};`).join("\n")}\n}`;

  return (
    <ToolPageLayout title="Tint and Shade Generator" description="Generate a Tailwind-style color scale from any base hue" icon={Palette} colorClass="bg-role-productivity">
      <div className="space-y-6 py-6">
        <div className="flex items-end gap-3">
          <div className="flex-1 max-w-xs"><Label>Base Color</Label><Input value={base} onChange={(e) => setBase(e.target.value)} /></div>
          <Input type="color" value={base} onChange={(e) => setBase(e.target.value)} className="w-16 h-10" />
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-11 gap-2">
          {palette.map((p) => {
            const cw = contrastRatio(p.hex, "#ffffff").toFixed(2);
            const cb = contrastRatio(p.hex, "#000000").toFixed(2);
            return (
              <button key={p.step} onClick={() => { navigator.clipboard.writeText(p.hex); toast.success(`Copied ${p.hex}`); }} className="rounded-lg overflow-hidden border text-left">
                <div style={{ background: p.hex, height: 80 }} />
                <div className="p-2 text-xs space-y-0.5">
                  <div className="font-bold">{p.step}</div>
                  <div className="font-mono text-[10px]">{p.hex}</div>
                  <div className="text-[10px] text-muted-foreground">W:{cw} B:{cb}</div>
                </div>
              </button>
            );
          })}
        </div>
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="relative"><pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono whitespace-pre">{cssExport}</pre><Button onClick={() => { navigator.clipboard.writeText(cssExport); toast.success("Copied"); }} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3" /></Button></div>
          <div className="relative"><pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono whitespace-pre">{tailwindExport}</pre><Button onClick={() => { navigator.clipboard.writeText(tailwindExport); toast.success("Copied"); }} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3" /></Button></div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default TintShadeGenerator;
