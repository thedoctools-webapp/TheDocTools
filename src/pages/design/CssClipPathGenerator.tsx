import { useState } from "react";
import { Pentagon, Copy } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

const PRESETS: Record<string, string> = {
  circle: "circle(50%)",
  ellipse: "ellipse(40% 50%)",
  triangle: "polygon(50% 0%, 0% 100%, 100% 100%)",
  rhombus: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
  pentagon: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)",
  hexagon: "polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)",
  star: "polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)",
  custom: "polygon(20% 0%, 80% 0%, 100% 100%, 0% 100%)",
};

const CssClipPathGenerator = () => {
  const [shape, setShape] = useState("triangle");
  const clipPath = PRESETS[shape] || PRESETS.triangle;
  const css = `clip-path: ${clipPath};`;

  return (
    <ToolPageLayout title="CSS Clip Path Generator" description="Generate CSS clip-path shapes with live preview" icon={Pentagon} colorClass="bg-tool-dev-web">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="space-y-1.5">
          <Label>Shape Preset</Label>
          <Select value={shape} onValueChange={setShape}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.keys(PRESETS).map(k => <SelectItem key={k} value={k}>{k.charAt(0).toUpperCase() + k.slice(1)}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Card className="border-border/50 bg-card/50">
          <CardContent className="p-8 flex items-center justify-center">
            <div className="w-64 h-64 bg-primary" style={{ clipPath }} />
          </CardContent>
        </Card>
        <Card className="border-border/50 bg-card/50">
          <CardContent className="p-4">
            <pre className="text-sm font-mono text-foreground">{css}</pre>
          </CardContent>
        </Card>
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => { navigator.clipboard.writeText(css); toast.success("Copied!"); }}>
            <Copy className="mr-2 h-4 w-4" />Copy CSS
          </Button>
        </div>
        <HowToUseSection steps={["Select a shape preset", "Preview the clip-path effect", "Copy the CSS code"]} />
        <FAQSection toolName="CSS Clip Path Generator" />
        <RelatedToolsGrid currentToolHref="/css-clip-path-generator" />
      </div>
    </ToolPageLayout>
  );
};

export default CssClipPathGenerator;
