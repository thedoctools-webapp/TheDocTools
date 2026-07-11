import { useState, useMemo } from "react";
import { Grid3X3, Copy, Plus, Minus } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

const palette = ["#5B8CFF", "#8B5CF6", "#EC4899", "#F59E0B", "#10B981", "#06B6D4", "#EF4444", "#84CC16"];
const presets = {
  "Holy Grail": { cols: ["1fr", "3fr", "1fr"], rows: ["80px", "1fr", "60px"], areas: ["header header header", "nav main aside", "footer footer footer"] },
  "Dashboard": { cols: ["240px", "1fr"], rows: ["64px", "1fr"], areas: ["nav header", "nav main"] },
  "Cards 3x3": { cols: ["1fr", "1fr", "1fr"], rows: ["1fr", "1fr", "1fr"], areas: [] as string[] },
};

const CssGridGenerator = () => {
  const [cols, setCols] = useState<string[]>(["1fr", "1fr", "1fr"]);
  const [rows, setRows] = useState<string[]>(["100px", "100px"]);
  const [colGap, setColGap] = useState(12);
  const [rowGap, setRowGap] = useState(12);
  const [justify, setJustify] = useState("stretch");
  const [align, setAlign] = useState("stretch");
  const [areas, setAreas] = useState<string[]>([]);

  const css = useMemo(() => {
    const useAreas = areas.length === rows.length && areas.every((a) => a.split(/\s+/).length === cols.length);
    return [
      ".grid {",
      `  display: grid;`,
      `  grid-template-columns: ${cols.join(" ")};`,
      `  grid-template-rows: ${rows.join(" ")};`,
      useAreas ? `  grid-template-areas:\n    ${areas.map((a) => `"${a}"`).join("\n    ")};` : "",
      `  column-gap: ${colGap}px;`,
      `  row-gap: ${rowGap}px;`,
      `  justify-items: ${justify};`,
      `  align-items: ${align};`,
      "}",
    ].filter(Boolean).join("\n");
  }, [cols, rows, colGap, rowGap, justify, align, areas]);

  const copy = () => { navigator.clipboard.writeText(css); toast.success("CSS copied"); };

  const setCol = (i: number, v: string) => setCols((c) => c.map((x, j) => (j === i ? v : x)));
  const setRow = (i: number, v: string) => setRows((r) => r.map((x, j) => (j === i ? v : x)));

  const loadPreset = (name: keyof typeof presets) => {
    const p = presets[name]; setCols(p.cols); setRows(p.rows); setAreas(p.areas);
  };

  const totalCells = cols.length * rows.length;

  return (
    <ToolPageLayout title="CSS Grid Generator" description="Visual CSS Grid builder with template areas and live code export" icon={Grid3X3} colorClass="bg-role-productivity">
      <div className="grid lg:grid-cols-[360px_1fr] gap-6 py-6">
        <div className="space-y-4">
          <div className="flex gap-2">{Object.keys(presets).map((p) => <Button key={p} size="sm" variant="outline" onClick={() => loadPreset(p as any)}>{p}</Button>)}</div>
          <div>
            <div className="flex items-center justify-between mb-2"><Label className="text-xs uppercase">Columns ({cols.length})</Label>
              <div className="flex gap-1"><Button size="icon" variant="outline" className="h-6 w-6" onClick={() => setCols((c) => [...c, "1fr"])}><Plus className="h-3 w-3" /></Button><Button size="icon" variant="outline" className="h-6 w-6" onClick={() => setCols((c) => c.length > 1 ? c.slice(0, -1) : c)} aria-label="Add column"><Minus className="h-3 w-3" /></Button></div>
            </div>
            <div className="space-y-1">{cols.map((c, i) => <Input key={i} value={c} onChange={(e) => setCol(i, e.target.value)} className="h-8 text-xs" />)}</div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-2"><Label className="text-xs uppercase">Rows ({rows.length})</Label>
              <div className="flex gap-1"><Button size="icon" variant="outline" className="h-6 w-6" onClick={() => setRows((r) => [...r, "100px"])}><Plus className="h-3 w-3" /></Button><Button size="icon" variant="outline" className="h-6 w-6" onClick={() => setRows((r) => r.length > 1 ? r.slice(0, -1) : r)} aria-label="Add row"><Minus className="h-3 w-3" /></Button></div>
            </div>
            <div className="space-y-1">{rows.map((r, i) => <Input key={i} value={r} onChange={(e) => setRow(i, e.target.value)} className="h-8 text-xs" />)}</div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label className="text-xs">Col gap</Label><Input type="number" value={colGap} onChange={(e) => setColGap(Number(e.target.value))} className="h-8" /></div>
            <div><Label className="text-xs">Row gap</Label><Input type="number" value={rowGap} onChange={(e) => setRowGap(Number(e.target.value))} className="h-8" /></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><Label className="text-xs">justify-items</Label><Select value={justify} onValueChange={setJustify}><SelectTrigger className="h-8"><SelectValue /></SelectTrigger><SelectContent>{["stretch", "start", "center", "end"].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
            <div><Label className="text-xs">align-items</Label><Select value={align} onValueChange={setAlign}><SelectTrigger className="h-8"><SelectValue /></SelectTrigger><SelectContent>{["stretch", "start", "center", "end"].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
          </div>
          <div className="text-xs text-muted-foreground">{cols.length} cols × {rows.length} rows = {totalCells} cells</div>
        </div>
        <div className="space-y-4">
          <div className="border-2 border-dashed rounded-lg p-3 bg-muted/20" style={{ minHeight: 400, display: "grid", gridTemplateColumns: cols.join(" "), gridTemplateRows: rows.join(" "), columnGap: colGap, rowGap, justifyItems: justify as any, alignItems: align as any }}>
            {Array.from({ length: totalCells }).map((_, i) => (
              <div key={i} className="rounded-md flex items-center justify-center text-white font-semibold text-sm" style={{ background: palette[i % palette.length], minHeight: 60, width: justify === "stretch" ? "100%" : "80px", height: align === "stretch" ? "100%" : "60px" }}>{i + 1}</div>
            ))}
          </div>
          <div className="relative">
            <pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono overflow-x-auto whitespace-pre">{css}</pre>
            <Button onClick={copy} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3 mr-1" />Copy</Button>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default CssGridGenerator;
