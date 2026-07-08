import { useState, useRef, useEffect } from "react";
import { Activity, Copy, Play } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const presets: Record<string, [number, number, number, number]> = {
  ease: [0.25, 0.1, 0.25, 1], "ease-in": [0.42, 0, 1, 1], "ease-out": [0, 0, 0.58, 1], "ease-in-out": [0.42, 0, 0.58, 1], linear: [0, 0, 1, 1], "bounce-in": [0.68, -0.55, 0.27, 1.55], "elastic-out": [0.5, 1.5, 0.5, 1],
};

const SIZE = 300;

const BezierEasingVisualizer = () => {
  const [p1, setP1] = useState({ x: 0.25, y: 0.1 });
  const [p2, setP2] = useState({ x: 0.25, y: 1 });
  const [drag, setDrag] = useState<null | "p1" | "p2">(null);
  const [animKey, setAnimKey] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);

  const toSvg = (p: { x: number; y: number }) => ({ x: p.x * SIZE, y: SIZE - p.y * SIZE });
  const fromSvg = (e: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: Math.max(-0.5, Math.min(1.5, (e.clientX - r.left) / SIZE)), y: Math.max(-0.5, Math.min(1.5, 1 - (e.clientY - r.top) / SIZE)) };
  };

  useEffect(() => {
    const up = () => setDrag(null); window.addEventListener("pointerup", up); return () => window.removeEventListener("pointerup", up);
  }, []);

  const move = (e: React.PointerEvent) => { if (!drag) return; const p = fromSvg(e); if (drag === "p1") setP1(p); else setP2(p); };

  const cssVal = `cubic-bezier(${p1.x.toFixed(2)}, ${p1.y.toFixed(2)}, ${p2.x.toFixed(2)}, ${p2.y.toFixed(2)})`;
  const a = toSvg({ x: 0, y: 0 }), b = toSvg({ x: 1, y: 1 }), c1 = toSvg(p1), c2 = toSvg(p2);

  return (
    <ToolPageLayout title="Bezier Curve Easing Visualizer" description="Design cubic-bezier easing curves with live animation preview" icon={Activity} colorClass="bg-role-productivity">
      <div className="grid lg:grid-cols-2 gap-6 py-6">
        <div className="space-y-4">
          <svg ref={svgRef} width={SIZE} height={SIZE} className="border rounded-lg bg-muted/20 touch-none" onPointerMove={move}>
            {Array.from({ length: 7 }).map((_, i) => <g key={i}><line x1={i * 50} y1={0} x2={i * 50} y2={SIZE} stroke="currentColor" strokeOpacity={0.1} /><line x1={0} y1={i * 50} x2={SIZE} y2={i * 50} stroke="currentColor" strokeOpacity={0.1} /></g>)}
            <line x1={a.x} y1={a.y} x2={c1.x} y2={c1.y} stroke="hsl(var(--primary))" strokeDasharray="4 4" strokeOpacity={0.5} />
            <line x1={b.x} y1={b.y} x2={c2.x} y2={c2.y} stroke="hsl(var(--primary))" strokeDasharray="4 4" strokeOpacity={0.5} />
            <path d={`M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`} stroke="hsl(var(--primary))" strokeWidth={3} fill="none" />
            <circle cx={a.x} cy={a.y} r={5} fill="currentColor" />
            <circle cx={b.x} cy={b.y} r={5} fill="currentColor" />
            <circle cx={c1.x} cy={c1.y} r={9} fill="hsl(var(--primary))" className="cursor-grab" onPointerDown={() => setDrag("p1")} />
            <circle cx={c2.x} cy={c2.y} r={9} fill="hsl(var(--primary))" className="cursor-grab" onPointerDown={() => setDrag("p2")} />
          </svg>
          <div className="grid grid-cols-4 gap-2">
            <Input type="number" step={0.01} value={p1.x.toFixed(2)} onChange={(e) => setP1({ ...p1, x: +e.target.value })} />
            <Input type="number" step={0.01} value={p1.y.toFixed(2)} onChange={(e) => setP1({ ...p1, y: +e.target.value })} />
            <Input type="number" step={0.01} value={p2.x.toFixed(2)} onChange={(e) => setP2({ ...p2, x: +e.target.value })} />
            <Input type="number" step={0.01} value={p2.y.toFixed(2)} onChange={(e) => setP2({ ...p2, y: +e.target.value })} />
          </div>
        </div>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">{Object.entries(presets).map(([k, v]) => <Button key={k} size="sm" variant="outline" onClick={() => { setP1({ x: v[0], y: v[1] }); setP2({ x: v[2], y: v[3] }); }}>{k}</Button>)}</div>
          <div className="border rounded-lg p-4 bg-muted/20">
            <div className="flex items-center justify-between mb-3"><span className="text-sm font-semibold">Animation Preview</span><Button size="sm" onClick={() => setAnimKey((k) => k + 1)}><Play className="h-3 w-3 mr-1" />Play</Button></div>
            <div className="relative h-16 bg-background rounded-md overflow-hidden">
              <div key={animKey} className="absolute top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-primary" style={{ animation: `slideX 1s ${cssVal} forwards` }} />
            </div>
            <style>{`@keyframes slideX { from { left: 4px; } to { left: calc(100% - 44px); } }`}</style>
          </div>
          <div className="relative">
            <pre className="bg-muted/50 border rounded-lg p-4 text-sm font-mono">transition-timing-function: {cssVal};</pre>
            <Button onClick={() => { navigator.clipboard.writeText(cssVal); toast.success("Copied"); }} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3" /></Button>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default BezierEasingVisualizer;
