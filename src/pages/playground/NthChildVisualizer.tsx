import { useState, useMemo } from "react";
import { Grid3X3, Copy, Check } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";

const parse = (f: string): { a: number; b: number } | null => {
  const s = f.trim().toLowerCase();
  if (s === "odd") return { a: 2, b: 1 };
  if (s === "even") return { a: 2, b: 0 };
  if (/^-?\d+$/.test(s)) return { a: 0, b: parseInt(s) };
  const m = s.match(/^(-?\d*)n(?:\s*([+-])\s*(\d+))?$/);
  if (!m) return null;
  const a = m[1] === "" || m[1] === "+" ? 1 : m[1] === "-" ? -1 : parseInt(m[1]);
  const b = m[2] && m[3] ? (m[2] === "-" ? -1 : 1) * parseInt(m[3]) : 0;
  return { a, b };
};
const matches = ({ a, b }: { a: number; b: number }, idx: number) => { if (a === 0) return idx === b; const k = (idx - b) / a; return k >= 0 && Number.isInteger(k); };

const NthChildVisualizer = () => {
  const [formula, setFormula] = useState("2n+1");
  const [count, setCount] = useState(20);
  const parsed = useMemo(() => parse(formula), [formula]);
  const matched = useMemo(() => parsed ? Array.from({ length: count }, (_, i) => matches(parsed, i + 1)) : [], [parsed, count]);
  const matchCount = matched.filter(Boolean).length;

  const explain = useMemo(() => {
    if (!parsed) return "Invalid formula";
    if (parsed.a === 0) return `Selects only the ${parsed.b}${["st", "nd", "rd"][parsed.b - 1] || "th"} element`;
    if (parsed.a === 2 && parsed.b === 1) return "Selects every odd element";
    if (parsed.a === 2 && parsed.b === 0) return "Selects every even element";
    return `Selects every ${Math.abs(parsed.a)}${["st", "nd", "rd"][Math.abs(parsed.a) - 1] || "th"} element${parsed.b ? ` starting from element ${parsed.b}` : ""}`;
  }, [parsed]);

  const cssOut = `li:nth-child(${formula}) {\n  background: hsl(var(--primary));\n  color: white;\n}`;

  return (
    <ToolPageLayout title="CSS nth-child Visualizer" description="Visualize CSS :nth-child() selectors interactively" icon={Grid3X3} colorClass="bg-role-productivity">
      <div className="space-y-6 py-6">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]"><Label>Formula</Label><Input value={formula} onChange={(e) => setFormula(e.target.value)} placeholder="2n+1, odd, even, 5..." /></div>
          <div className="w-48"><Label>Items: {count}</Label><Slider value={[count]} onValueChange={(v) => setCount(v[0])} min={1} max={50} /></div>
        </div>
        <div className="flex flex-wrap gap-2">{["odd", "even", "2n", "3n", "3n+1", "-n+3", "5"].map((p) => <Button key={p} size="sm" variant="outline" onClick={() => setFormula(p)}>{p}</Button>)}</div>
        <div className="text-sm text-muted-foreground">{explain} | {matchCount} of {count} elements match</div>
        <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
          {matched.map((m, i) => (
            <div key={i} className={`aspect-square rounded-md flex items-center justify-center text-sm font-semibold transition ${m ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground opacity-40"}`}>{i + 1}{m && <Check className="h-3 w-3 ml-0.5" />}</div>
          ))}
        </div>
        <div className="relative"><pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono whitespace-pre">{cssOut}</pre><Button onClick={() => { navigator.clipboard.writeText(cssOut); toast.success("Copied"); }} size="sm" className="absolute top-2 right-2"><Copy className="h-3 w-3" /></Button></div>
      </div>
    </ToolPageLayout>
  );
};
export default NthChildVisualizer;
