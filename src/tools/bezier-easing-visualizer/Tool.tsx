import { useRef } from "react";
import { Spline } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { AnimatedSample } from "../shared/CssPreview";
import config from "./tool.config";
import { BEZIER_PRESETS, BEZIER_Y_MAX, BEZIER_Y_MIN, DEFAULT_BEZIER_OPTIONS, bezierPoints, bezierValue, type BezierOptions } from "./engine";

const SIZE = 240, PAD = 60, TOP = -0.5, BOTTOM = 1.5;
const sx = (x: number) => PAD + x * SIZE, sy = (y: number) => PAD / 2 + ((BOTTOM - y) / (BOTTOM - TOP)) * SIZE * 2;
const round2 = (value: number) => Math.round(value * 100) / 100;

function Curve({ options, setOptions }: { options: BezierOptions; setOptions: (options: BezierOptions) => void }) {
  const svg = useRef<SVGSVGElement>(null), dragging = useRef<1 | 2 | null>(null);
  let p: BezierOptions | null = null;
  try { p = bezierPoints(options); } catch { p = null; }
  const move = (event: React.PointerEvent) => {
    if (!dragging.current || !svg.current) return;
    const box = svg.current.getBoundingClientRect(), scale = (SIZE + PAD * 2) / box.width;
    const x = round2(Math.min(1, Math.max(0, ((event.clientX - box.left) * scale - PAD) / SIZE)));
    const y = round2(Math.min(BOTTOM, Math.max(TOP, BOTTOM - (((event.clientY - box.top) * scale - PAD / 2) / (SIZE * 2)) * (BOTTOM - TOP))));
    setOptions(dragging.current === 1 ? { ...options, x1: x, y1: y } : { ...options, x2: x, y2: y });
  };
  const handle = (which: 1 | 2, x: number, y: number) => (
    <circle cx={sx(x)} cy={sy(Math.min(BOTTOM, Math.max(TOP, y)))} r={11} className="cursor-grab fill-primary" onPointerDown={(event) => { dragging.current = which; (event.target as Element).setPointerCapture(event.pointerId); }} onPointerUp={() => { dragging.current = null; }} />
  );
  return (
    <svg ref={svg} viewBox={`0 0 ${SIZE + PAD * 2} ${SIZE * 2 + PAD}`} className="w-full max-w-sm touch-none rounded-md border border-border bg-card text-foreground" role="img" aria-label={p ? `Easing curve ${bezierValue(options)}. Drag the two handles, or use the number boxes below.` : "Easing curve: not shown until every number can be read"} onPointerMove={move}>
      <rect x={sx(0)} y={sy(1)} width={SIZE} height={sy(0) - sy(1)} className="fill-muted stroke-border" />
      <line x1={sx(0)} y1={sy(0)} x2={sx(1)} y2={sy(1)} stroke="currentColor" strokeOpacity={0.25} strokeDasharray="4 4" />
      {p && <>
        <line x1={sx(0)} y1={sy(0)} x2={sx(p.x1)} y2={sy(p.y1)} stroke="currentColor" strokeOpacity={0.5} />
        <line x1={sx(1)} y1={sy(1)} x2={sx(p.x2)} y2={sy(p.y2)} stroke="currentColor" strokeOpacity={0.5} />
        <path d={`M ${sx(0)} ${sy(0)} C ${sx(p.x1)} ${sy(p.y1)}, ${sx(p.x2)} ${sy(p.y2)}, ${sx(1)} ${sy(1)}`} fill="none" strokeWidth={3} className="stroke-primary" />
        {handle(1, p.x1, p.y1)}
        {handle(2, p.x2, p.y2)}
      </>}
      <text x={sx(0)} y={sy(0) + 16} fontSize={11} fill="currentColor">start</text>
      <text x={sx(1) - 20} y={sy(1) - 8} fontSize={11} fill="currentColor">end</text>
    </svg>
  );
}

const FIELDS = [["x1", "x1 (0 to 1)", 0, 1], ["y1", `y1 (${BEZIER_Y_MIN} to ${BEZIER_Y_MAX})`, BEZIER_Y_MIN, BEZIER_Y_MAX], ["x2", "x2 (0 to 1)", 0, 1], ["y2", `y2 (${BEZIER_Y_MIN} to ${BEZIER_Y_MAX})`, BEZIER_Y_MIN, BEZIER_Y_MAX]] as const;

export default function BezierEasingVisualizerTool() {
  return (
    <TextToolShell<BezierOptions> config={config} icon={Spline} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_BEZIER_OPTIONS} actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Ready curves">
            {BEZIER_PRESETS.map(([name, preset]) => <Button key={name} type="button" size="sm" variant="outline" className="min-h-11" onClick={() => setOptions(preset)}>{name}</Button>)}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Curve options={options} setOptions={setOptions} />
            <div className="space-y-4">
              <div className="grid max-w-sm grid-cols-2 gap-3">
                {FIELDS.map(([key, label, min, max]) => <NumberField key={key} id={`bezier-${key}`} label={label} value={options[key]} min={min} max={max} step={0.01} onChange={(value) => setOptions({ ...options, [key]: value })} />)}
              </div>
              <AnimatedSample label="Sample movement with this easing" sampleClassName="h-12 w-12 rounded-full bg-primary" make={() => ({ frames: [{ transform: "translateX(-90px)" }, { transform: "translateX(90px)" }], timing: { duration: 1200, easing: bezierValue(options), fill: "both" } })} />
            </div>
          </div>
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }} />
  );
}
