import { useState, useMemo } from "react";
import { Sparkles, Copy, Play } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

const animations: Record<string, string> = {
  fadeIn: `0% { opacity: 0; } 100% { opacity: 1; }`,
  fadeInUp: `0% { opacity: 0; transform: translateY(30px); } 100% { opacity: 1; transform: translateY(0); }`,
  slideInLeft: `0% { transform: translateX(-100%); } 100% { transform: translateX(0); }`,
  slideInRight: `0% { transform: translateX(100%); } 100% { transform: translateX(0); }`,
  bounce: `0%, 100% { transform: translateY(0); } 50% { transform: translateY(-30px); }`,
  bounceIn: `0% { transform: scale(0.3); opacity: 0; } 50% { transform: scale(1.1); } 100% { transform: scale(1); opacity: 1; }`,
  zoomIn: `0% { transform: scale(0); } 100% { transform: scale(1); }`,
  zoomOut: `0% { transform: scale(1); } 100% { transform: scale(0); }`,
  flipX: `0% { transform: perspective(400px) rotateX(0); } 100% { transform: perspective(400px) rotateX(360deg); }`,
  rotateIn: `0% { transform: rotate(-200deg); opacity: 0; } 100% { transform: rotate(0); opacity: 1; }`,
  spin360: `0% { transform: rotate(0); } 100% { transform: rotate(360deg); }`,
  shake: `0%, 100% { transform: translateX(0); } 25% { transform: translateX(-10px); } 75% { transform: translateX(10px); }`,
  wobble: `0%, 100% { transform: translateX(0) rotate(0); } 25% { transform: translateX(-25px) rotate(-5deg); } 75% { transform: translateX(20px) rotate(5deg); }`,
  pulse: `0%, 100% { transform: scale(1); } 50% { transform: scale(1.1); }`,
  heartBeat: `0%, 100% { transform: scale(1); } 14%, 42% { transform: scale(1.3); } 28%, 70% { transform: scale(1); }`,
  tada: `0% { transform: scale(1); } 10%, 20% { transform: scale(0.9) rotate(-3deg); } 30%, 50%, 70%, 90% { transform: scale(1.1) rotate(3deg); } 40%, 60%, 80% { transform: scale(1.1) rotate(-3deg); } 100% { transform: scale(1); }`,
  rubberBand: `0% { transform: scale(1); } 30% { transform: scaleX(1.25) scaleY(0.75); } 40% { transform: scaleX(0.75) scaleY(1.25); } 100% { transform: scale(1); }`,
  flash: `0%, 50%, 100% { opacity: 1; } 25%, 75% { opacity: 0; }`,
  swing: `0% { transform: rotate(0); } 20% { transform: rotate(15deg); } 40% { transform: rotate(-10deg); } 60% { transform: rotate(5deg); } 80% { transform: rotate(-5deg); } 100% { transform: rotate(0); }`,
  float: `0%, 100% { transform: translateY(0); } 50% { transform: translateY(-15px); }`,
};

const CssAnimationGenerator = () => {
  const [name, setName] = useState("fadeInUp");
  const [duration, setDuration] = useState(1);
  const [delay, setDelay] = useState(0);
  const [easing, setEasing] = useState("ease");
  const [iter, setIter] = useState("1");
  const [direction, setDirection] = useState("normal");
  const [key, setKey] = useState(0);

  const css = useMemo(() => `@keyframes ${name} {\n  ${animations[name]}\n}\n\n.element {\n  animation: ${name} ${duration}s ${easing} ${delay}s ${iter} ${direction};\n}`, [name, duration, delay, easing, iter, direction]);

  return (
    <ToolPageLayout title="CSS Animation Generator" description="Pre-built CSS animations with customizable parameters" icon={Sparkles} colorClass="bg-role-productivity">
      <style>{`@keyframes ${name}_demo { ${animations[name]} }`}</style>
      <div className="grid lg:grid-cols-[280px_1fr] gap-6 py-6">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-1 max-h-80 overflow-y-auto">
            {Object.keys(animations).map((a) => <button key={a} onClick={() => { setName(a); setKey((k) => k + 1); }} className={`px-3 py-2 text-xs rounded-md text-left ${name === a ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-muted/70"}`}>{a}</button>)}
          </div>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-xs">Duration: {duration}s</Label><Slider value={[duration]} onValueChange={(v) => setDuration(v[0])} min={0.1} max={5} step={0.1} /></div>
            <div><Label className="text-xs">Delay: {delay}s</Label><Slider value={[delay]} onValueChange={(v) => setDelay(v[0])} min={0} max={3} step={0.1} /></div>
            <div><Label className="text-xs">Easing</Label><Select value={easing} onValueChange={setEasing}><SelectTrigger className="h-8"><SelectValue /></SelectTrigger><SelectContent>{["ease", "linear", "ease-in", "ease-out", "ease-in-out"].map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent></Select></div>
            <div><Label className="text-xs">Iterations</Label><Input value={iter} onChange={(e) => setIter(e.target.value)} className="h-8" /></div>
            <div><Label className="text-xs">Direction</Label><Select value={direction} onValueChange={setDirection}><SelectTrigger className="h-8"><SelectValue /></SelectTrigger><SelectContent>{["normal", "reverse", "alternate", "alternate-reverse"].map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent></Select></div>
          </div>
          <div className="border rounded-lg bg-muted/20 flex items-center justify-center" style={{ height: 280 }}>
            <div key={key} className="w-24 h-24 rounded-xl bg-primary flex items-center justify-center text-primary-foreground font-bold" style={{ animation: `${name}_demo ${duration}s ${easing} ${delay}s ${iter} ${direction}` }}>Demo</div>
          </div>
          <div className="flex gap-2"><Button size="sm" onClick={() => setKey((k) => k + 1)}><Play className="h-3 w-3 mr-1" />Replay</Button></div>
          <div className="relative"><pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono whitespace-pre overflow-x-auto">{css}</pre><Button onClick={() => { navigator.clipboard.writeText(css); toast.success("Copied"); }} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3" /></Button></div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default CssAnimationGenerator;
