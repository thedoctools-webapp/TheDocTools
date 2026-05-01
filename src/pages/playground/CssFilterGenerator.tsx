import { useState, useMemo } from "react";
import { Sparkles, Copy } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import FileUploadZone from "@/components/FileUploadZone";
import { toast } from "sonner";

const sample = "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=900";
const presets: Record<string, Partial<Record<string, number>>> = {
  Clarendon: { contrast: 120, saturate: 125, brightness: 115 },
  Moon: { grayscale: 100, contrast: 110, brightness: 110 },
  Lofi: { saturate: 110, contrast: 150 },
  Mayfair: { contrast: 110, saturate: 110, sepia: 15 },
  Reset: {},
};

const CssFilterGenerator = () => {
  const [src, setSrc] = useState(sample);
  const [vals, setVals] = useState<Record<string, number>>({ blur: 0, brightness: 100, contrast: 100, grayscale: 0, "hue-rotate": 0, invert: 0, opacity: 100, saturate: 100, sepia: 0 });
  const [enabled, setEnabled] = useState<Record<string, boolean>>({});

  const filterStr = useMemo(() => {
    const units: Record<string, string> = { blur: "px", "hue-rotate": "deg" };
    const defaults: Record<string, number> = { brightness: 100, contrast: 100, opacity: 100, saturate: 100, blur: 0, grayscale: 0, "hue-rotate": 0, invert: 0, sepia: 0 };
    return Object.entries(vals).filter(([k, v]) => enabled[k] !== false && v !== defaults[k]).map(([k, v]) => `${k}(${v}${units[k] || (["brightness", "contrast", "opacity", "saturate", "grayscale", "invert", "sepia"].includes(k) ? "%" : "")})`).join(" ") || "none";
  }, [vals, enabled]);

  const set = (k: string, v: number) => setVals((s) => ({ ...s, [k]: v }));
  const onFile = (files: File[]) => { const f = files[0]; if (!f) return; const r = new FileReader(); r.onload = (e) => setSrc(e.target?.result as string); r.readAsDataURL(f); };

  return (
    <ToolPageLayout title="CSS Filter Generator" description="Build CSS filter effects with live preview" icon={Sparkles} colorClass="bg-tool-prod-misc">
      <div className="grid lg:grid-cols-[340px_1fr] gap-6 py-6">
        <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
          <div className="flex flex-wrap gap-1">{Object.keys(presets).map((p) => <Button key={p} size="sm" variant="outline" onClick={() => { const preset = presets[p as keyof typeof presets]; setVals((v) => ({ ...v, ...{ blur: 0, brightness: 100, contrast: 100, grayscale: 0, "hue-rotate": 0, invert: 0, opacity: 100, saturate: 100, sepia: 0 }, ...preset })); }}>{p}</Button>)}</div>
          {Object.keys(vals).map((k) => {
            const max = k === "blur" ? 20 : k === "hue-rotate" ? 360 : ["brightness", "contrast", "saturate"].includes(k) ? 300 : 100;
            return (
              <div key={k} className="space-y-1">
                <div className="flex items-center justify-between"><Label className="text-xs">{k}: {vals[k]}{k === "blur" ? "px" : k === "hue-rotate" ? "°" : "%"}</Label><Switch checked={enabled[k] !== false} onCheckedChange={(c) => setEnabled((s) => ({ ...s, [k]: c }))} /></div>
                <Slider value={[vals[k]]} onValueChange={(v) => set(k, v[0])} max={max} />
              </div>
            );
          })}
        </div>
        <div className="space-y-4">
          <FileUploadZone onFilesSelected={onFile} acceptedTypes="image/*" />
          <div className="border rounded-lg overflow-hidden bg-muted">
            <img src={src} alt="" style={{ filter: filterStr, width: "100%", display: "block" }} crossOrigin="anonymous" />
          </div>
          <div className="relative">
            <pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono">filter: {filterStr};</pre>
            <Button onClick={() => { navigator.clipboard.writeText(`filter: ${filterStr};`); toast.success("Copied"); }} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3" /></Button>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default CssFilterGenerator;
