import { useState, useMemo, useId } from "react";
import { Move, Copy } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const ScrollbarStyler = () => {
  const id = `sb-${useId().replace(/:/g, "")}`;
  const [width, setWidth] = useState(12);
  const [thumb, setThumb] = useState("#5B8CFF");
  const [thumbHover, setThumbHover] = useState("#3D6EE5");
  const [track, setTrack] = useState("#0B1220");
  const [thumbRadius, setThumbRadius] = useState(8);
  const [trackRadius, setTrackRadius] = useState(8);
  const [borderW, setBorderW] = useState(2);

  const css = useMemo(() => `.${id}::-webkit-scrollbar { width: ${width}px; height: ${width}px; }
.${id}::-webkit-scrollbar-track { background: ${track}; border-radius: ${trackRadius}px; }
.${id}::-webkit-scrollbar-thumb { background: ${thumb}; border-radius: ${thumbRadius}px; border: ${borderW}px solid ${track}; }
.${id}::-webkit-scrollbar-thumb:hover { background: ${thumbHover}; }
.${id} { scrollbar-width: thin; scrollbar-color: ${thumb} ${track}; }`, [id, width, thumb, thumbHover, track, thumbRadius, trackRadius, borderW]);

  const exportCss = css.replace(new RegExp(id, "g"), "scrollable");

  return (
    <ToolPageLayout title="CSS Scrollbar Styler" description="Design custom scrollbar appearances with live preview" icon={Move} colorClass="bg-role-productivity">
      <style>{css}</style>
      <div className="grid lg:grid-cols-[340px_1fr] gap-6 py-6">
        <div className="space-y-3">
          <div><Label className="text-xs">Width: {width}px</Label><Slider value={[width]} onValueChange={(v) => setWidth(v[0])} min={4} max={24} /></div>
          <div><Label className="text-xs">Thumb radius: {thumbRadius}px</Label><Slider value={[thumbRadius]} onValueChange={(v) => setThumbRadius(v[0])} max={20} /></div>
          <div><Label className="text-xs">Track radius: {trackRadius}px</Label><Slider value={[trackRadius]} onValueChange={(v) => setTrackRadius(v[0])} max={20} /></div>
          <div><Label className="text-xs">Border (padding): {borderW}px</Label><Slider value={[borderW]} onValueChange={(v) => setBorderW(v[0])} max={6} /></div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label className="text-xs">Thumb</Label><Input type="color" value={thumb} onChange={(e) => setThumb(e.target.value)} className="h-9" /></div>
            <div><Label className="text-xs">Thumb hover</Label><Input type="color" value={thumbHover} onChange={(e) => setThumbHover(e.target.value)} className="h-9" /></div>
            <div><Label className="text-xs">Track</Label><Input type="color" value={track} onChange={(e) => setTrack(e.target.value)} className="h-9" /></div>
          </div>
        </div>
        <div className="space-y-4">
          <div className={`${id} h-80 overflow-y-auto border rounded-lg p-4 bg-muted/20`}>
            {Array.from({ length: 30 }).map((_, i) => <p key={i} className="mb-3 text-sm">Item {i + 1}: Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna.</p>)}
          </div>
          <div className="relative">
            <pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono whitespace-pre-wrap">{exportCss}</pre>
            <Button onClick={() => { navigator.clipboard.writeText(exportCss); toast.success("Copied"); }} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3" /></Button>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default ScrollbarStyler;
