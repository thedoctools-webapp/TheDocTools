import { useState, useMemo } from "react";
import { Box, Copy } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { parseColor, rgbToHsl, toHex, withLightness } from "@/tools/shared/colorMath";
import { toast } from "sonner";

type Shape = "flat" | "concave" | "convex" | "pressed" | "inset";

const NeumorphismGenerator = () => {
  const [bg, setBg] = useState("#E0E5EC");
  const [size, setSize] = useState(180);
  const [radius, setRadius] = useState(40);
  const [blur, setBlur] = useState(30);
  const [distance, setDistance] = useState(15);
  const [intensity, setIntensity] = useState(0.2);
  const [shape, setShape] = useState<Shape>("flat");

  const { lightShadow, darkShadow, gradient } = useMemo(() => {
    const base = parseColor(bg);
    const { l } = rgbToHsl(base);
    const shift = intensity * 60;
    const light = toHex(withLightness(base, Math.min(100, l + shift)));
    const dark = toHex(withLightness(base, Math.max(0, l - shift)));
    let g = "none";
    if (shape === "concave") g = `linear-gradient(145deg, ${dark}, ${light})`;
    if (shape === "convex") g = `linear-gradient(145deg, ${light}, ${dark})`;
    return { lightShadow: light, darkShadow: dark, gradient: g };
  }, [bg, shape, intensity]);

  const inset = shape === "pressed" || shape === "inset" ? "inset " : "";
  const boxShadow = `${inset}${distance}px ${distance}px ${blur}px ${darkShadow}, ${inset}-${distance}px -${distance}px ${blur}px ${lightShadow}`;
  const css = `.neumorph {\n  background: ${shape === "flat" || shape === "pressed" || shape === "inset" ? bg : gradient};\n  border-radius: ${radius}px;\n  box-shadow: ${boxShadow};\n}`;

  return (
    <ToolPageLayout title="Neumorphism Generator" description="Soft UI / neumorphism CSS box-shadow generator" icon={Box} colorClass="bg-role-productivity">
      <div className="grid lg:grid-cols-[320px_1fr] gap-6 py-6">
        <div className="space-y-3">
          <div><Label className="text-xs">Background</Label><Input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="h-9" /></div>
          <div><Label className="text-xs">Size: {size}px</Label><Slider value={[size]} onValueChange={(v) => setSize(v[0])} min={50} max={300} /></div>
          <div><Label className="text-xs">Radius: {radius}px</Label><Slider value={[radius]} onValueChange={(v) => setRadius(v[0])} max={size / 2} /></div>
          <div><Label className="text-xs">Blur: {blur}px</Label><Slider value={[blur]} onValueChange={(v) => setBlur(v[0])} min={5} max={50} /></div>
          <div><Label className="text-xs">Distance: {distance}px</Label><Slider value={[distance]} onValueChange={(v) => setDistance(v[0])} min={1} max={30} /></div>
          <div><Label className="text-xs">Shadow strength: {intensity.toFixed(2)}</Label><Slider value={[intensity * 100]} onValueChange={(v) => setIntensity(v[0] / 100)} min={5} max={50} /></div>
          <div><Label className="text-xs">Shape</Label><Select value={shape} onValueChange={(v) => setShape(v as Shape)}><SelectTrigger className="h-8"><SelectValue /></SelectTrigger><SelectContent>{(["flat", "concave", "convex", "pressed", "inset"] as Shape[]).map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select></div>
        </div>
        <div className="space-y-4">
          <div className="rounded-lg flex items-center justify-center" style={{ background: bg, minHeight: 400 }}>
            <div style={{ width: size, height: size, borderRadius: radius, background: shape === "concave" || shape === "convex" ? gradient : bg, boxShadow }} />
          </div>
          <div className="relative"><pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono whitespace-pre">{css}</pre><Button onClick={() => { navigator.clipboard.writeText(css); toast.success("Copied"); }} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3" /></Button></div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default NeumorphismGenerator;
