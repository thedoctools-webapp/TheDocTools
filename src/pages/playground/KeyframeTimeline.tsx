import { useState, useMemo } from "react";
import { Clock, Copy, Plus, Trash2, Play } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

type Frame = { pct: number; translateX: number; translateY: number; rotate: number; scale: number; opacity: number; bg: string };

const initial: Frame[] = [
  { pct: 0, translateX: 0, translateY: 0, rotate: 0, scale: 1, opacity: 1, bg: "#5B8CFF" },
  { pct: 100, translateX: 200, translateY: 0, rotate: 360, scale: 1.2, opacity: 1, bg: "#EC4899" },
];

const KeyframeTimeline = () => {
  const [frames, setFrames] = useState<Frame[]>(initial);
  const [sel, setSel] = useState(0);
  const [duration, setDuration] = useState(2);
  const [easing, setEasing] = useState("ease");
  const [iter, setIter] = useState("infinite");
  const [name, setName] = useState("myAnimation");
  const [key, setKey] = useState(0);

  const sorted = [...frames].sort((a, b) => a.pct - b.pct);

  const css = useMemo(() => {
    const kf = sorted.map((f) => `  ${f.pct}% { transform: translate(${f.translateX}px, ${f.translateY}px) rotate(${f.rotate}deg) scale(${f.scale}); opacity: ${f.opacity}; background: ${f.bg}; }`).join("\n");
    return `@keyframes ${name} {\n${kf}\n}\n\n.element {\n  animation: ${name} ${duration}s ${easing} ${iter};\n}`;
  }, [sorted, name, duration, easing, iter]);

  const update = (patch: Partial<Frame>) => setFrames((f) => f.map((x, i) => i === sel ? { ...x, ...patch } : x));
  const addFrame = () => setFrames((f) => [...f, { pct: 50, translateX: 100, translateY: 0, rotate: 180, scale: 1, opacity: 1, bg: "#10B981" }]);
  const delFrame = (i: number) => { if (frames.length <= 2) return; setFrames((f) => f.filter((_, j) => j !== i)); setSel(0); };

  const f = frames[sel];

  return (
    <ToolPageLayout title="CSS Keyframe Timeline" description="Visual timeline editor for CSS @keyframes animations" icon={Clock} colorClass="bg-role-productivity">
      <style>{`@keyframes ${name}_preview { ${sorted.map(fr => `${fr.pct}% { transform: translate(${fr.translateX}px, ${fr.translateY}px) rotate(${fr.rotate}deg) scale(${fr.scale}); opacity: ${fr.opacity}; background: ${fr.bg}; }`).join(" ")} }`}</style>
      <div className="grid lg:grid-cols-[340px_1fr] gap-6 py-6">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div><Label className="text-xs">Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} className="h-8" /></div>
            <div><Label className="text-xs">Duration: {duration}s</Label><Slider value={[duration]} onValueChange={(v) => setDuration(v[0])} min={0.1} max={10} step={0.1} /></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label className="text-xs">Easing</Label><Select value={easing} onValueChange={setEasing}><SelectTrigger className="h-8"><SelectValue /></SelectTrigger><SelectContent>{["ease", "linear", "ease-in", "ease-out", "ease-in-out"].map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent></Select></div>
            <div><Label className="text-xs">Iterations</Label><Input value={iter} onChange={(e) => setIter(e.target.value)} className="h-8" /></div>
          </div>
          <div className="border rounded-lg p-3 space-y-2 bg-muted/30">
            <div className="flex items-center justify-between"><span className="text-sm font-semibold">Keyframe {sel + 1}</span>{frames.length > 2 && <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() = aria-label="Remove keyframe"> delFrame(sel)}><Trash2 className="h-3 w-3" /></Button>}</div>
            <div><Label className="text-xs">At: {f.pct}%</Label><Slider value={[f.pct]} onValueChange={(v) => update({ pct: v[0] })} max={100} /></div>
            <div><Label className="text-xs">translateX: {f.translateX}px</Label><Slider value={[f.translateX]} onValueChange={(v) => update({ translateX: v[0] })} min={-300} max={300} /></div>
            <div><Label className="text-xs">translateY: {f.translateY}px</Label><Slider value={[f.translateY]} onValueChange={(v) => update({ translateY: v[0] })} min={-200} max={200} /></div>
            <div><Label className="text-xs">rotate: {f.rotate}°</Label><Slider value={[f.rotate]} onValueChange={(v) => update({ rotate: v[0] })} min={-720} max={720} /></div>
            <div><Label className="text-xs">scale: {f.scale}</Label><Slider value={[f.scale * 10]} onValueChange={(v) => update({ scale: v[0] / 10 })} min={1} max={30} /></div>
            <div><Label className="text-xs">opacity: {f.opacity}</Label><Slider value={[f.opacity * 100]} onValueChange={(v) => update({ opacity: v[0] / 100 })} max={100} /></div>
            <div><Label className="text-xs">color</Label><Input type="color" value={f.bg} onChange={(e) => update({ bg: e.target.value })} className="h-8" /></div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="border rounded-lg p-4 bg-muted/20">
            <div className="flex items-center justify-between mb-2"><span className="text-xs font-semibold">Timeline</span><div className="flex gap-1"><Button size="sm" variant="outline" onClick={addFrame}><Plus className="h-3 w-3" /></Button><Button size="sm" onClick={() => setKey((k) => k + 1)}><Play className="h-3 w-3" /></Button></div></div>
            <div className="relative h-12 bg-background rounded-md">
              {frames.map((fr, i) => (
                <button key={i} onClick={() => setSel(i)} className={`absolute top-1 h-10 w-3 rounded ${sel === i ? "bg-primary" : "bg-muted-foreground/50"}`} style={{ left: `calc(${fr.pct}% - 6px)` }} title={`${fr.pct}%`} />
              ))}
            </div>
          </div>
          <div className="border rounded-lg p-8 bg-muted/20 flex items-center justify-center" style={{ minHeight: 320 }}>
            <div key={key} className="w-16 h-16 rounded-lg" style={{ animation: `${name}_preview ${duration}s ${easing} ${iter}` }} />
          </div>
          <div className="relative"><pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono whitespace-pre overflow-x-auto">{css}</pre><Button onClick={() => { navigator.clipboard.writeText(css); toast.success("Copied"); }} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3" /></Button></div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default KeyframeTimeline;
