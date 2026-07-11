import { useState, useMemo } from "react";
import { LayoutGrid, Copy, Shuffle, RotateCcw } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const dirs = ["row", "row-reverse", "column", "column-reverse"] as const;
const wraps = ["nowrap", "wrap", "wrap-reverse"] as const;
const justifies = ["flex-start", "flex-end", "center", "space-between", "space-around", "space-evenly"] as const;
const aligns = ["stretch", "flex-start", "flex-end", "center", "baseline"] as const;
const colors = ["#5B8CFF", "#8B5CF6", "#EC4899", "#F59E0B", "#10B981", "#06B6D4", "#EF4444", "#84CC16", "#F97316", "#6366F1", "#14B8A6", "#A855F7"];

type ChildOverride = { grow?: number; shrink?: number; basis?: string; alignSelf?: string; order?: number };

const Seg = ({ value, options, onChange }: { value: string; options: readonly string[]; onChange: (v: any) => void }) => (
  <div className="flex flex-wrap gap-1 p-1 bg-muted rounded-lg">
    {options.map((o) => (
      <button key={o} onClick={() => onChange(o)} className={`px-3 py-1.5 text-xs rounded-md transition ${value === o ? "bg-primary text-primary-foreground" : "hover:bg-background/60"}`}>{o}</button>
    ))}
  </div>
);

const FlexboxPlayground = () => {
  const [direction, setDirection] = useState<typeof dirs[number]>("row");
  const [wrap, setWrap] = useState<typeof wraps[number]>("wrap");
  const [justify, setJustify] = useState<typeof justifies[number]>("flex-start");
  const [align, setAlign] = useState<typeof aligns[number]>("stretch");
  const [alignContent, setAlignContent] = useState<typeof justifies[number]>("flex-start");
  const [gap, setGap] = useState(8);
  const [count, setCount] = useState(6);
  const [w, setW] = useState(80);
  const [h, setH] = useState(80);
  const [selected, setSelected] = useState<number | null>(null);
  const [overrides, setOverrides] = useState<Record<number, ChildOverride>>({});

  const containerStyle: React.CSSProperties = { display: "flex", flexDirection: direction, flexWrap: wrap, justifyContent: justify, alignItems: align, alignContent: wrap !== "nowrap" ? alignContent : undefined, gap: `${gap}px` };

  const css = useMemo(() => {
    const lines = [".container {", `  display: flex;`, `  flex-direction: ${direction};`, `  flex-wrap: ${wrap};`, `  justify-content: ${justify};`, `  align-items: ${align};`];
    if (wrap !== "nowrap") lines.push(`  align-content: ${alignContent};`);
    lines.push(`  gap: ${gap}px;`, "}");
    Object.entries(overrides).forEach(([i, o]) => {
      const rules: string[] = [];
      if (o.grow !== undefined) rules.push(`  flex-grow: ${o.grow};`);
      if (o.shrink !== undefined) rules.push(`  flex-shrink: ${o.shrink};`);
      if (o.basis) rules.push(`  flex-basis: ${o.basis};`);
      if (o.alignSelf) rules.push(`  align-self: ${o.alignSelf};`);
      if (o.order !== undefined) rules.push(`  order: ${o.order};`);
      if (rules.length) lines.push("", `.item-${Number(i) + 1} {`, ...rules, "}");
    });
    return lines.join("\n");
  }, [direction, wrap, justify, align, alignContent, gap, overrides]);

  const copy = () => { navigator.clipboard.writeText(css); toast.success("CSS copied"); };
  const randomize = () => {
    setDirection(dirs[Math.floor(Math.random() * dirs.length)]);
    setWrap(wraps[Math.floor(Math.random() * wraps.length)]);
    setJustify(justifies[Math.floor(Math.random() * justifies.length)]);
    setAlign(aligns[Math.floor(Math.random() * aligns.length)]);
    setGap(Math.floor(Math.random() * 32));
  };
  const reset = () => { setDirection("row"); setWrap("wrap"); setJustify("flex-start"); setAlign("stretch"); setGap(8); setOverrides({}); setSelected(null); };

  const setOv = (i: number, patch: ChildOverride) => setOverrides((o) => ({ ...o, [i]: { ...o[i], ...patch } }));

  return (
    <ToolPageLayout title="Flexbox Playground" description="Visual sandbox for CSS Flexbox with live preview and code export" icon={LayoutGrid} colorClass="bg-role-productivity">
      <div className="grid lg:grid-cols-[340px_1fr] gap-6 py-6">
        <div className="space-y-4">
          <div><Label className="text-xs uppercase mb-2 block">Direction</Label><Seg value={direction} options={dirs} onChange={setDirection} /></div>
          <div><Label className="text-xs uppercase mb-2 block">Wrap</Label><Seg value={wrap} options={wraps} onChange={setWrap} /></div>
          <div><Label className="text-xs uppercase mb-2 block">Justify Content</Label><Seg value={justify} options={justifies} onChange={setJustify} /></div>
          <div><Label className="text-xs uppercase mb-2 block">Align Items</Label><Seg value={align} options={aligns} onChange={setAlign} /></div>
          {wrap !== "nowrap" && <div><Label className="text-xs uppercase mb-2 block">Align Content</Label><Seg value={alignContent} options={justifies} onChange={setAlignContent} /></div>}
          <div><Label className="text-xs">Gap: {gap}px</Label><Slider value={[gap]} onValueChange={(v) => setGap(v[0])} max={48} /></div>
          <div><Label className="text-xs">Children: {count}</Label><Slider value={[count]} onValueChange={(v) => setCount(v[0])} min={1} max={12} /></div>
          <div><Label className="text-xs">Width: {w}px</Label><Slider value={[w]} onValueChange={(v) => setW(v[0])} min={20} max={200} /></div>
          <div><Label className="text-xs">Height: {h}px</Label><Slider value={[h]} onValueChange={(v) => setH(v[0])} min={20} max={200} /></div>
          <div className="flex gap-2"><Button onClick={randomize} variant="outline" size="sm"><Shuffle className="h-3 w-3 mr-1" />Random</Button><Button onClick={reset} variant="outline" size="sm"><RotateCcw className="h-3 w-3 mr-1" />Reset</Button></div>
          {selected !== null && (
            <div className="border rounded-lg p-3 space-y-2 bg-muted/30">
              <div className="text-sm font-semibold">Item #{selected + 1} overrides</div>
              <div><Label className="text-xs">flex-grow: {overrides[selected]?.grow ?? 0}</Label><Slider value={[overrides[selected]?.grow ?? 0]} onValueChange={(v) => setOv(selected, { grow: v[0] })} max={5} /></div>
              <div><Label className="text-xs">flex-shrink: {overrides[selected]?.shrink ?? 1}</Label><Slider value={[overrides[selected]?.shrink ?? 1]} onValueChange={(v) => setOv(selected, { shrink: v[0] })} max={5} /></div>
              <div><Label className="text-xs">order: {overrides[selected]?.order ?? 0}</Label><Slider value={[overrides[selected]?.order ?? 0]} onValueChange={(v) => setOv(selected, { order: v[0] })} min={-5} max={5} /></div>
              <div><Label className="text-xs mb-1 block">align-self</Label><Seg value={(overrides[selected]?.alignSelf as any) ?? "auto"} options={["auto", ...aligns] as any} onChange={(v) => setOv(selected, { alignSelf: v as string })} /></div>
              <Button size="sm" variant="ghost" onClick={() => { setOverrides((o) => { const n = { ...o }; delete n[selected]; return n; }); }}>Clear overrides</Button>
            </div>
          )}
        </div>
        <div className="space-y-4">
          <div className="border-2 border-dashed border-border rounded-lg p-4 bg-muted/20" style={{ height: 400 }}>
            <div style={{ ...containerStyle, height: "100%" }}>
              {Array.from({ length: count }).map((_, i) => {
                const o = overrides[i] || {};
                return (
                  <div key={i} role="button" tabIndex={0} aria-label={`Flex item ${i + 1}`} aria-pressed={selected === i} onClick={() => setSelected(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(i); } }} style={{ width: w, height: h, background: colors[i % colors.length], flexGrow: o.grow, flexShrink: o.shrink, flexBasis: o.basis, alignSelf: o.alignSelf as any, order: o.order, cursor: "pointer", borderRadius: 8 }} className={`flex items-center justify-center text-white font-bold text-lg transition ring-offset-2 ${selected === i ? "ring-4 ring-primary" : ""}`}>{i + 1}</div>
                );
              })}
            </div>
          </div>
          <div className="relative">
            <pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono overflow-x-auto">{css}</pre>
            <Button onClick={copy} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3 mr-1" />Copy</Button>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default FlexboxPlayground;
