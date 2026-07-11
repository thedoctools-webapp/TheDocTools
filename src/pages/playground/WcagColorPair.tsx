import { useState } from "react";
import { ShieldCheck, ArrowLeftRight } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { contrastRatio, hexToHsl, hslToHex } from "@/lib/colorUtils";

const Badge2 = ({ pass, label }: { pass: boolean; label: string }) => (
  <Badge variant={pass ? "default" : "destructive"} className={pass ? "bg-green-600" : ""}>{label}: {pass ? "PASS" : "FAIL"}</Badge>
);

const WcagColorPair = () => {
  const [fg, setFg] = useState("#FFFFFF");
  const [bg, setBg] = useState("#5B8CFF");
  const ratio = contrastRatio(fg, bg);
  const swap = () => { setFg(bg); setBg(fg); };

  const adjust = (which: "fg" | "bg", dir: 1 | -1) => {
    const c = which === "fg" ? fg : bg;
    const { h, s, l } = hexToHsl(c);
    const next = hslToHex(h, s, Math.max(0, Math.min(100, l + dir * 5)));
    if (which === "fg") setFg(next); else setBg(next);
  };

  return (
    <ToolPageLayout title="WCAG Color Pair Generator" description="Test color contrast against WCAG accessibility standards" icon={ShieldCheck} colorClass="bg-role-productivity">
      <div className="space-y-6 py-6">
        <div className="grid sm:grid-cols-[1fr_auto_1fr] gap-3 items-end">
          <div className="space-y-1"><Label>Foreground</Label><div className="flex gap-2"><Input value={fg} onChange={(e) => setFg(e.target.value)} /><Input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="w-16" /></div></div>
          <Button onClick={swap} variant="outline" size="icon" className="self-end" aria-label="Swap colors"><ArrowLeftRight className="h-4 w-4" /></Button>
          <div className="space-y-1"><Label>Background</Label><div className="flex gap-2"><Input value={bg} onChange={(e) => setBg(e.target.value)} /><Input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="w-16" /></div></div>
        </div>
        <div className="border rounded-lg p-8 text-center" style={{ background: bg, color: fg }}>
          <div className="text-5xl font-bold mb-3">{ratio.toFixed(2)}:1</div>
          <div className="text-xl mb-2">Heading at 24px</div>
          <div className="text-base">Body text at 16px should be readable here.</div>
          <div className="text-sm mt-2 opacity-90">Smaller body text at 14px sample.</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge2 pass={ratio >= 4.5} label="Normal AA (4.5:1)" />
          <Badge2 pass={ratio >= 7} label="Normal AAA (7:1)" />
          <Badge2 pass={ratio >= 3} label="Large AA (3:1)" />
          <Badge2 pass={ratio >= 4.5} label="Large AAA (4.5:1)" />
          <Badge2 pass={ratio >= 3} label="UI Components (3:1)" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => adjust("fg", 1)}>Lighten FG</Button>
          <Button size="sm" variant="outline" onClick={() => adjust("fg", -1)}>Darken FG</Button>
          <Button size="sm" variant="outline" onClick={() => adjust("bg", 1)}>Lighten BG</Button>
          <Button size="sm" variant="outline" onClick={() => adjust("bg", -1)}>Darken BG</Button>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default WcagColorPair;
