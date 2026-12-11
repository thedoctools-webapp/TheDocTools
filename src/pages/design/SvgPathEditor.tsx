import { useState, useRef, useCallback } from "react";
import { PenTool, Download, Copy } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { checkPathData } from "@/tools/shared/svgPathData";

const SvgPathEditor = () => {
  const [path, setPath] = useState("M 10 80 C 40 10, 65 10, 95 80 S 150 150, 180 80");
  const [fill, setFill] = useState("none");
  const [stroke, setStroke] = useState("#3b82f6");
  const [strokeWidth, setStrokeWidth] = useState(2);

  // Typed path data is checked before it is written into the code, so it cannot add attributes or tags.
  let checked = "", problem = "";
  try { checked = checkPathData(path); } catch (error) { problem = error instanceof Error ? error.message : "Path data cannot be read."; }
  const width = Number.isFinite(strokeWidth) && strokeWidth >= 0 && strokeWidth <= 100 ? strokeWidth : 2;
  const svgCode = problem ? "" : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <path d="${checked}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" />
</svg>`;

  const handleCopy = () => { if (!svgCode) return; navigator.clipboard.writeText(svgCode); toast.success("Copied!"); };

  return (
    <ToolPageLayout title="SVG Path Editor" description="Edit and preview SVG path data in real-time" icon={PenTool} colorClass="bg-role-dev">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Path Data</Label>
              <Textarea value={path} onChange={e => setPath(e.target.value)} rows={4} className="font-mono text-sm" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1"><Label className="text-xs">Stroke</Label><input type="color" value={stroke} onChange={e => setStroke(e.target.value)} className="w-full h-8 rounded border cursor-pointer" /></div>
              <div className="space-y-1"><Label className="text-xs">Fill</Label><input type="color" value={fill === "none" ? "#ffffff" : fill} onChange={e => setFill(e.target.value)} className="w-full h-8 rounded border cursor-pointer" /></div>
              <div className="space-y-1"><Label className="text-xs">Width</Label><input type="number" value={strokeWidth} onChange={e => setStrokeWidth(Number(e.target.value))} min={0.5} max={10} step={0.5} className="w-full h-8 rounded border px-2 text-sm bg-background" /></div>
            </div>
            <Button variant="outline" size="sm" onClick={() => setFill("none")}>No Fill</Button>
          </div>
          <Card className="border-border/50 bg-card/50">
            <CardContent className="p-4 flex items-center justify-center" style={{ background: "repeating-conic-gradient(hsl(var(--muted)) 0% 25%, transparent 0% 50%)", backgroundSize: "16px 16px" }}>
              <svg viewBox="0 0 200 200" width="200" height="200">
                {!problem && <path d={checked} fill={fill} stroke={stroke} strokeWidth={width} />}
              </svg>
            </CardContent>
          </Card>
        </div>
        <Card className="border-border/50 bg-card/50">
          <CardContent className="p-4">
            {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : <pre className="text-xs font-mono whitespace-pre-wrap text-muted-foreground">{svgCode}</pre>}
          </CardContent>
        </Card>
        <div className="flex gap-2 justify-center">
          <Button variant="outline" onClick={handleCopy} disabled={!svgCode}><Copy className="mr-2 h-4 w-4" />Copy SVG</Button>
        </div>
        <HowToUseSection steps={["Enter SVG path data", "Adjust stroke, fill, and width", "Preview updates in real-time", "Copy the SVG code"]} />
        <FAQSection toolName="SVG Path Editor" />
        <RelatedToolsGrid currentToolHref="/svg-path-editor" />
      </div>
    </ToolPageLayout>
  );
};

export default SvgPathEditor;
