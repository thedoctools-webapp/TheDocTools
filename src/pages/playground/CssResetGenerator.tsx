import { useState, useMemo } from "react";
import { FileCode, Copy, Download } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const sections: Record<string, { label: string; rules: string }> = {
  boxModel: { label: "Box Model", rules: `*, *::before, *::after { box-sizing: border-box; }\n* { margin: 0; padding: 0; }` },
  typography: { label: "Typography", rules: `body { line-height: 1.5; -webkit-font-smoothing: antialiased; }\nh1, h2, h3, h4, h5, h6 { font-size: inherit; font-weight: inherit; }` },
  lists: { label: "Lists", rules: `ul, ol { list-style: none; }` },
  links: { label: "Links", rules: `a { color: inherit; text-decoration: none; }` },
  forms: { label: "Forms", rules: `input, button, textarea, select { font: inherit; color: inherit; }\nbutton { background: none; border: none; cursor: pointer; }` },
  media: { label: "Media", rules: `img, picture, video, canvas, svg { display: block; max-width: 100%; }` },
  tables: { label: "Tables", rules: `table { border-collapse: collapse; border-spacing: 0; }` },
  accessibility: { label: "Accessibility", rules: `:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }\n@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; } }` },
  scrolling: { label: "Scrolling", rules: `html { scroll-behavior: smooth; }\nbody { overflow-y: scroll; }` },
  modern: { label: "Modern Resets", rules: `body { min-height: 100dvh; }\nh1, h2, h3 { text-wrap: balance; }\np { text-wrap: pretty; }` },
};

const CssResetGenerator = () => {
  const [active, setActive] = useState<Record<string, boolean>>(Object.fromEntries(Object.keys(sections).map((k) => [k, true])));
  const [minified, setMinified] = useState(false);

  const css = useMemo(() => {
    const out = Object.entries(sections).filter(([k]) => active[k]).map(([k, s]) => `/* ${s.label} */\n${s.rules}`).join("\n\n");
    return minified ? out.replace(/\s+/g, " ").replace(/\/\*[^*]*\*\//g, "").trim() : out;
  }, [active, minified]);

  const download = () => {
    const blob = new Blob([css], { type: "text/css" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "reset.css"; a.click();
  };

  return (
    <ToolPageLayout title="CSS Reset Generator" description="Build a custom CSS reset by toggling categories" icon={FileCode} colorClass="bg-role-productivity">
      <div className="grid lg:grid-cols-[320px_1fr] gap-6 py-6">
        <div className="space-y-2">
          {Object.entries(sections).map(([k, s]) => (
            <div key={k} className="flex items-center justify-between border rounded-md p-3"><Label htmlFor={k} className="cursor-pointer text-sm">{s.label}</Label><Switch id={k} checked={active[k]} onCheckedChange={(c) => setActive((a) => ({ ...a, [k]: c }))} /></div>
          ))}
          <div className="flex items-center justify-between border rounded-md p-3 mt-4 bg-muted/30"><Label htmlFor="min" className="cursor-pointer text-sm">Minify</Label><Switch id="min" checked={minified} onCheckedChange={setMinified} /></div>
        </div>
        <div className="space-y-3">
          <div className="text-xs text-muted-foreground">{css.length.toLocaleString()} bytes | {css.split("\n").length} lines</div>
          <div className="relative">
            <pre className="bg-muted/50 border rounded-lg p-4 text-xs font-mono whitespace-pre-wrap max-h-[600px] overflow-y-auto">{css}</pre>
            <div className="absolute top-2 right-2 flex gap-1"><Button onClick={() => { navigator.clipboard.writeText(css); toast.success("Copied"); }} size="sm"><Copy className="h-3 w-3" /></Button><Button onClick={download} size="sm" variant="outline"><Download className="h-3 w-3" /></Button></div>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
};
export default CssResetGenerator;
