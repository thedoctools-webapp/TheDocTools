import { useState, useMemo } from "react";
import { Sparkles, Copy } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const bgs: Record<string, string> = {
  Purple: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
  Sunset: "linear-gradient(135deg, #ff9a9e 0%, #fad0c4 50%, #fbc2eb 100%)",
  Ocean: "linear-gradient(135deg, #2af598 0%, #009efd 100%)",
  Aurora: "linear-gradient(135deg, #00c6ff 0%, #0072ff 100%)",
  Nebula: "linear-gradient(135deg, #1f1c2c 0%, #928dab 100%)",
};

const GlassmorphismGenerator = () => {
  const [bgKey, setBgKey] = useState("Purple");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [bgOpacity, setBgOpacity] = useState(15);
  const [blur, setBlur] = useState(20);
  const [saturation, setSaturation] = useState(150);
  const [borderOpacity, setBorderOpacity] = useState(20);
  const [borderW, setBorderW] = useState(1);
  const [radius, setRadius] = useState(20);

  const rgba = (hex: string, a: number) => { const h = hex.replace("#", ""); const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16); return `rgba(${r}, ${g}, ${b}, ${a / 100})`; };

  const style = useMemo(() => ({
    background: rgba(bgColor, bgOpacity),
    backdropFilter: `blur(${blur}px) saturate(${saturation}%)`,
    WebkitBackdropFilter: `blur(${blur}px) saturate(${saturation}%)`,
    border: `${borderW}px solid ${rgba("#ffffff", borderOpacity)}`,
    borderRadius: radius,
  } as React.CSSProperties), [bgColor, bgOpacity, blur, saturation, borderOpacity, borderW, radius]);

  const css = `.glass {\n  background: ${rgba(bgColor, bgOpacity)};\n  backdrop-filter: blur(${blur}px) saturate(${saturation}%);\n  -webkit-backdrop-filter: blur(${blur}px) saturate(${saturation}%);\n  border: ${borderW}px solid ${rgba("#ffffff", borderOpacity)};\n  border-radius: ${radius}px;\n}`;

  return (
    <ToolPageLayout title="Glassmorphism Generator" description="Frosted glass CSS effects with backdrop-filter" icon={Sparkles} colorClass="bg-role-productivity">
      <div className="grid lg:grid-cols-[320px_1fr] gap-6 py-6">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">{Object.keys(bgs).map((k) => <Button key={k} size="sm" variant={bgKey === k ? "default" : "outline"} onClick={() => setBgKey(k)}>{k}</Button>)}</div>
          <div><Label className="text-xs">Tint</Label><Input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-9" /></div>
          <div><Label className="text-xs">Tint opacity: {bgOpacity}%</Label><Slider value={[bgOpacity]} onValueChange={(v) => setBgOpacity(v[0])} max={100} /></div>
          <div><Label className="text-xs">Blur: {blur}px</Label><Slider value={[blur]} onValueChange={(v) => setBlur(v[0])} max={40} /></div>
          <div><Label className="text-xs">Saturation: {saturation}%</Label><Slider value={[saturation]} onValueChange={(v) => setSaturation(v[0])} min={100} max={200} /></div>
          <div><Label className="text-xs">Border opacity: {borderOpacity}%</Label><Slider value={[borderOpacity]} onValueChange={(v) => setBorderOpacity(v[0])} max={100} /></div>
          <div><Label className="text-xs">Border width: {borderW}px</Label><Slider value={[borderW]} onValueChange={(v) => setBorderW(v[0])} max={4} /></div>
          <div><Label className="text-xs">Radius: {radius}px</Label><Slider value={[radius]} onValueChange={(v) => setRadius(v[0])} max={40} /></div>
        </div>
        <div className="space-y-4">
          <div className="rounded-lg p-12 flex items-center justify-center" style={{ background: bgs[bgKey], minHeight: 380 }}>
            <div className="p-8 max-w-xs" style={style}>
              <div className="w-12 h-12 rounded-full bg-white/30 mb-4" />
              <div className="text-white text-xl font-bold mb-2">Glass Card</div>
              <div className="text-white/80 text-sm mb-4">Frosted glass UI element with backdrop blur and saturation.</div>
              <button className="px-4 py-2 rounded-md bg-white/20 text-white text-sm">Action</button>
            </div>
          </div>
          <div className="relative"><pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono whitespace-pre">{css}</pre><Button onClick={() => { navigator.clipboard.writeText(css); toast.success("Copied"); }} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3" /></Button></div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default GlassmorphismGenerator;
