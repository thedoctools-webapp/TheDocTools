import { useState } from "react";
import { Palette } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const hexToRgb = (hex: string) => {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return { r, g, b };
};

const rgbToHsl = (r: number, g: number, b: number) => {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
};

const ColorCodeConverter = () => {
  const [input, setInput] = useState("#3B82F6");
  const [result, setResult] = useState<Record<string, string>>({});

  const handleConvert = () => {
    const hex = input.trim();
    if (!/^#?[0-9A-Fa-f]{6}$/.test(hex)) { toast.error("Enter a valid hex color."); return; }
    const fullHex = hex.startsWith("#") ? hex : `#${hex}`;
    const { r, g, b } = hexToRgb(fullHex);
    const { h, s, l } = rgbToHsl(r, g, b);
    setResult({
      HEX: fullHex.toUpperCase(),
      RGB: `rgb(${r}, ${g}, ${b})`,
      HSL: `hsl(${h}, ${s}%, ${l}%)`,
      "CSS Variable": `${h} ${s}% ${l}%`,
    });
    toast.success("Color converted!");
  };

  return (
    <ToolPageLayout title="Color Code Converter" description="Convert between HEX, RGB, and HSL color formats" icon={Palette} colorClass="bg-tool-dev-web">
      <div className="space-y-4 py-6">
        <div className="flex gap-2 items-center">
          <input type="color" value={input.startsWith("#") ? input : `#${input}`} onChange={(e) => setInput(e.target.value)} className="h-10 w-10 rounded cursor-pointer" />
          <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="#3B82F6" className="font-mono flex-1" />
          <Button onClick={handleConvert}>Convert</Button>
        </div>
        {Object.keys(result).length > 0 && (
          <div className="rounded-lg border divide-y">
            <div className="h-20 rounded-t-lg" style={{ backgroundColor: result.HEX }} />
            {Object.entries(result).map(([key, val]) => (
              <div key={key} className="flex items-center justify-between px-4 py-2 text-sm">
                <span className="font-medium text-foreground">{key}</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-muted-foreground">{val}</span>
                  <Button variant="ghost" size="sm" onClick={() => { navigator.clipboard.writeText(val); toast.success("Copied!"); }}>Copy</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <HowToUseSection steps={["Enter a HEX color code or use the color picker", "Click Convert", "Copy any color format"]} />
      <FAQSection toolName="Color Code Converter" />
      <RelatedToolsGrid currentToolHref="/color-code-converter" />
    </ToolPageLayout>
  );
};

export default ColorCodeConverter;
