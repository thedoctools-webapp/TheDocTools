import { useState, useMemo } from "react";
import { Triangle, Copy } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

type Dir = "up" | "down" | "left" | "right" | "up-left" | "up-right" | "down-left" | "down-right";
const dirs: Dir[] = ["up-left", "up", "up-right", "left", "right", "down-left", "down", "down-right"];

const borderCss = (dir: Dir, w: number, h: number, color: string) => {
  const t = (side: string, sz: number, c: string) => `border-${side}: ${sz}px solid ${c};`;
  switch (dir) {
    case "up": return `width: 0; height: 0; ${t("left", w / 2, "transparent")} ${t("right", w / 2, "transparent")} ${t("bottom", h, color)}`;
    case "down": return `width: 0; height: 0; ${t("left", w / 2, "transparent")} ${t("right", w / 2, "transparent")} ${t("top", h, color)}`;
    case "left": return `width: 0; height: 0; ${t("top", h / 2, "transparent")} ${t("bottom", h / 2, "transparent")} ${t("right", w, color)}`;
    case "right": return `width: 0; height: 0; ${t("top", h / 2, "transparent")} ${t("bottom", h / 2, "transparent")} ${t("left", w, color)}`;
    case "up-left": return `width: 0; height: 0; ${t("top", h, color)} ${t("right", w, "transparent")}`;
    case "up-right": return `width: 0; height: 0; ${t("top", h, color)} ${t("left", w, "transparent")}`;
    case "down-left": return `width: 0; height: 0; ${t("bottom", h, color)} ${t("right", w, "transparent")}`;
    case "down-right": return `width: 0; height: 0; ${t("bottom", h, color)} ${t("left", w, "transparent")}`;
  }
};
const clipPath = (dir: Dir) => {
  const map: Record<Dir, string> = { up: "50% 0%, 100% 100%, 0% 100%", down: "0% 0%, 100% 0%, 50% 100%", left: "100% 0%, 100% 100%, 0% 50%", right: "0% 0%, 0% 100%, 100% 50%", "up-left": "0% 0%, 100% 0%, 0% 100%", "up-right": "0% 0%, 100% 0%, 100% 100%", "down-left": "0% 0%, 0% 100%, 100% 100%", "down-right": "100% 0%, 0% 100%, 100% 100%" };
  return map[dir];
};

const CssTriangleGenerator = () => {
  const [dir, setDir] = useState<Dir>("up");
  const [w, setW] = useState(120);
  const [h, setH] = useState(120);
  const [color, setColor] = useState("#5B8CFF");
  const [bg, setBg] = useState("#0B1220");
  const [method, setMethod] = useState<"border" | "clip" | "svg">("border");

  const css = useMemo(() => {
    if (method === "border") return `.triangle {\n  ${borderCss(dir, w, h, color).split(" ").join(" ")}\n}`;
    if (method === "clip") return `.triangle {\n  width: ${w}px;\n  height: ${h}px;\n  background: ${color};\n  clip-path: polygon(${clipPath(dir)});\n}`;
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n  <polygon points="${clipPath(dir).split(", ").map(pt => pt.split(" ").map((p, i) => parseFloat(p) / 100 * (i === 0 ? w : h)).join(",")).join(" ")}" fill="${color}" />\n</svg>`;
  }, [dir, w, h, color, method]);

  return (
    <ToolPageLayout title="CSS Triangle Generator" description="Generate CSS triangles with the border trick or clip-path" icon={Triangle} colorClass="bg-role-productivity">
      <div className="grid lg:grid-cols-[320px_1fr] gap-6 py-6">
        <div className="space-y-4">
          <div>
            <Label className="text-xs uppercase mb-2 block">Direction</Label>
            <div className="grid grid-cols-3 gap-1">{dirs.map((d, i) => i === 4 ? <div key="c" /> : null).map(() => null)}{dirs.slice(0, 3).map((d) => <Button key={d} size="sm" variant={dir === d ? "default" : "outline"} onClick={() => setDir(d)}>{d}</Button>)}{[dirs[3], null, dirs[4]].map((d, i) => d ? <Button key={d} size="sm" variant={dir === d ? "default" : "outline"} onClick={() => setDir(d)}>{d}</Button> : <div key={i} />)}{dirs.slice(5).map((d) => <Button key={d} size="sm" variant={dir === d ? "default" : "outline"} onClick={() => setDir(d)}>{d}</Button>)}</div>
          </div>
          <div><Label className="text-xs">Width: {w}px</Label><Slider value={[w]} onValueChange={(v) => setW(v[0])} max={200} /></div>
          <div><Label className="text-xs">Height: {h}px</Label><Slider value={[h]} onValueChange={(v) => setH(v[0])} max={200} /></div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label className="text-xs">Color</Label><Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9" /></div>
            <div><Label className="text-xs">Background</Label><Input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="h-9" /></div>
          </div>
          <div className="flex gap-2">{(["border", "clip", "svg"] as const).map((m) => <Button key={m} size="sm" variant={method === m ? "default" : "outline"} onClick={() => setMethod(m)}>{m}</Button>)}</div>
        </div>
        <div className="space-y-4">
          <div className="rounded-lg flex items-center justify-center" style={{ background: bg, height: 320 }}>
            {method === "border" && <div style={Object.fromEntries(borderCss(dir, w, h, color).split(";").filter(Boolean).map((r) => { const [k, v] = r.split(":"); return [k.trim().replace(/-([a-z])/g, (_, l) => l.toUpperCase()), v.trim()]; })) as any} />}
            {method === "clip" && <div style={{ width: w, height: h, background: color, clipPath: `polygon(${clipPath(dir)})` }} />}
            {method === "svg" && <div dangerouslySetInnerHTML={{ __html: css }} />}
          </div>
          <div className="relative">
            <pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono whitespace-pre-wrap">{css}</pre>
            <Button onClick={() => { navigator.clipboard.writeText(css); toast.success("Copied"); }} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3" /></Button>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default CssTriangleGenerator;
