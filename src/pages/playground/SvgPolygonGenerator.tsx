import { useState, useMemo } from "react";
import { Pentagon, Copy, Download } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

const SIZE = 400;

const SvgPolygonGenerator = () => {
  const [sides, setSides] = useState(6);
  const [outerR, setOuterR] = useState(150);
  const [innerR, setInnerR] = useState(75);
  const [rotation, setRotation] = useState(0);
  const [star, setStar] = useState(false);
  const [fill, setFill] = useState("#5B8CFF");
  const [stroke, setStroke] = useState("#0B1220");
  const [strokeW, setStrokeW] = useState(2);

  const points = useMemo(() => {
    const cx = SIZE / 2, cy = SIZE / 2;
    const n = star ? sides * 2 : sides;
    return Array.from({ length: n }).map((_, i) => {
      const r = star && i % 2 === 1 ? innerR : outerR;
      const a = ((360 / n) * i + rotation - 90) * Math.PI / 180;
      return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
    });
  }, [sides, outerR, innerR, rotation, star]);

  const ptsStr = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const clipPts = points.map((p) => `${(p.x / SIZE * 100).toFixed(1)}% ${(p.y / SIZE * 100).toFixed(1)}%`).join(", ");
  const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}">\n  <polygon points="${ptsStr}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}" />\n</svg>`;
  const clipCss = `clip-path: polygon(${clipPts});`;

  const download = () => { const blob = new Blob([svgMarkup], { type: "image/svg+xml" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "polygon.svg"; a.click(); };

  return (
    <ToolPageLayout title="SVG Polygon Generator" description="Generate regular polygons and stars with SVG and clip-path output" icon={Pentagon} colorClass="bg-role-productivity">
      <div className="grid lg:grid-cols-[320px_1fr] gap-6 py-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between"><Label className="text-sm">Star mode</Label><Switch checked={star} onCheckedChange={setStar} /></div>
          <div><Label className="text-xs">Sides: {sides}</Label><Slider value={[sides]} onValueChange={(v) => setSides(v[0])} min={3} max={20} /></div>
          <div><Label className="text-xs">Outer radius: {outerR}</Label><Slider value={[outerR]} onValueChange={(v) => setOuterR(v[0])} min={10} max={200} /></div>
          {star && <div><Label className="text-xs">Inner radius: {innerR}</Label><Slider value={[innerR]} onValueChange={(v) => setInnerR(v[0])} min={10} max={200} /></div>}
          <div><Label className="text-xs">Rotation: {rotation}°</Label><Slider value={[rotation]} onValueChange={(v) => setRotation(v[0])} max={360} /></div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label className="text-xs">Fill</Label><Input type="color" value={fill} onChange={(e) => setFill(e.target.value)} className="h-9" /></div>
            <div><Label className="text-xs">Stroke</Label><Input type="color" value={stroke} onChange={(e) => setStroke(e.target.value)} className="h-9" /></div>
          </div>
          <div><Label className="text-xs">Stroke width: {strokeW}</Label><Slider value={[strokeW]} onValueChange={(v) => setStrokeW(v[0])} max={20} /></div>
        </div>
        <div className="space-y-4">
          <div className="border rounded-lg bg-muted/20 flex items-center justify-center">
            <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
              <polygon points={ptsStr} fill={fill} stroke={stroke} strokeWidth={strokeW} />
            </svg>
          </div>
          <div className="space-y-2">
            <div className="relative"><pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono whitespace-pre overflow-x-auto">{svgMarkup}</pre><div className="absolute top-2 right-2 flex gap-1"><Button size="sm" onClick={() => { navigator.clipboard.writeText(svgMarkup); toast.success("Copied"); }}><Copy className="h-3 w-3" /></Button><Button size="sm" variant="outline" onClick={download}><Download className="h-3 w-3" /></Button></div></div>
            <div className="relative"><pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono whitespace-pre-wrap">{clipCss}</pre><Button size="sm" className="absolute top-2 right-2" onClick={() => { navigator.clipboard.writeText(clipCss); toast.success("Copied"); }}><Copy className="h-3 w-3" /></Button></div>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default SvgPolygonGenerator;
