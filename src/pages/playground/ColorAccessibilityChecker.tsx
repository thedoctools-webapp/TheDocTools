import { useState } from "react";
import { ShieldCheck, Plus, Trash2 } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { contrastRatio } from "@/lib/colorUtils";

type Color = { name: string; hex: string };

const ColorAccessibilityChecker = () => {
  const [colors, setColors] = useState<Color[]>([
    { name: "Primary", hex: "#5B8CFF" }, { name: "Background", hex: "#0B1220" }, { name: "Text", hex: "#FFFFFF" }, { name: "Muted", hex: "#94A3B8" }, { name: "Accent", hex: "#EC4899" },
  ]);

  const update = (i: number, patch: Partial<Color>) => setColors((c) => c.map((x, j) => i === j ? { ...x, ...patch } : x));
  const add = () => colors.length < 20 && setColors((c) => [...c, { name: `Color ${c.length + 1}`, hex: "#888888" }]);
  const remove = (i: number) => setColors((c) => c.filter((_, j) => j !== i));

  const cellColor = (r: number) => r >= 7 ? "bg-green-600/30 text-green-300" : r >= 4.5 ? "bg-yellow-600/30 text-yellow-300" : r >= 3 ? "bg-orange-600/30 text-orange-300" : "bg-red-600/30 text-red-300";

  const total = colors.length * (colors.length - 1);
  let aaPass = 0, aaaPass = 0;
  colors.forEach((a, i) => colors.forEach((b, j) => { if (i === j) return; const r = contrastRatio(a.hex, b.hex); if (r >= 4.5) aaPass++; if (r >= 7) aaaPass++; }));

  return (
    <ToolPageLayout title="Color Accessibility Checker" description="WCAG contrast matrix audit for full color palettes" icon={ShieldCheck} colorClass="bg-role-productivity">
      <div className="space-y-6 py-6">
        <div className="space-y-2">
          {colors.map((c, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input value={c.name} onChange={(e) => update(i, { name: e.target.value })} className="max-w-[180px] h-8" />
              <Input value={c.hex} onChange={(e) => update(i, { hex: e.target.value })} className="max-w-[120px] h-8 font-mono text-xs" />
              <Input type="color" value={c.hex} onChange={(e) => update(i, { hex: e.target.value })} className="w-12 h-8 p-1" />
              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => remove(i)} aria-label="Remove color"><Trash2 className="h-3 w-3" /></Button>
            </div>
          ))}
          <Button size="sm" variant="outline" onClick={add}><Plus className="h-3 w-3 mr-1" />Add color</Button>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="border rounded-lg p-3"><div className="text-xs text-muted-foreground">Total pairs</div><div className="text-2xl font-bold">{total}</div></div>
          <div className="border rounded-lg p-3"><div className="text-xs text-muted-foreground">AA pass rate</div><div className="text-2xl font-bold">{total ? Math.round(aaPass / total * 100) : 0}%</div></div>
          <div className="border rounded-lg p-3"><div className="text-xs text-muted-foreground">AAA pass rate</div><div className="text-2xl font-bold">{total ? Math.round(aaaPass / total * 100) : 0}%</div></div>
        </div>
        <div className="overflow-x-auto">
          <table className="text-xs border-collapse">
            <thead><tr><th className="p-2"></th>{colors.map((c) => <th key={c.name} className="p-2 text-center" style={{ minWidth: 60 }}><div className="w-6 h-6 mx-auto rounded mb-1" style={{ background: c.hex }} /><div className="font-normal text-[10px]">{c.name}</div></th>)}</tr></thead>
            <tbody>
              {colors.map((row, i) => (
                <tr key={i}>
                  <td className="p-2 font-semibold"><div className="flex items-center gap-1.5"><div className="w-4 h-4 rounded" style={{ background: row.hex }} />{row.name}</div></td>
                  {colors.map((col, j) => {
                    if (i === j) return <td key={j} className="p-2 text-center text-muted-foreground">-</td>;
                    const r = contrastRatio(row.hex, col.hex);
                    return <td key={j} className={`p-2 text-center font-mono ${cellColor(r)}`}>{r.toFixed(2)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default ColorAccessibilityChecker;
