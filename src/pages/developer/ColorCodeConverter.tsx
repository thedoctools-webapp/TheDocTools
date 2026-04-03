import { useState, useMemo, useCallback } from "react";
import { Palette, Eye } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const hexToRgb = (hex: string) => {
  const h = hex.replace("#", "");
  return { r: parseInt(h.substring(0, 2), 16), g: parseInt(h.substring(2, 4), 16), b: parseInt(h.substring(4, 6), 16) };
};
const rgbToHsl = (r: number, g: number, b: number) => {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
};
const hslToRgb = (h: number, s: number, l: number) => {
  h /= 360; s /= 100; l /= 100;
  let r, g, b;
  if (s === 0) { r = g = b = l; }
  else {
    const hue2rgb = (p: number, q: number, t: number) => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1/6) return p + (q - p) * 6 * t; if (t < 1/2) return q; if (t < 2/3) return p + (q - p) * (2/3 - t) * 6; return p; };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1/3); g = hue2rgb(p, q, h); b = hue2rgb(p, q, h - 1/3);
  }
  return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
};
const rgbToHex = (r: number, g: number, b: number) => "#" + [r, g, b].map(c => c.toString(16).padStart(2, "0")).join("").toUpperCase();

const luminance = (r: number, g: number, b: number) => {
  const [rs, gs, bs] = [r, g, b].map(c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
};
const contrastRatio = (c1: { r: number; g: number; b: number }, c2: { r: number; g: number; b: number }) => {
  const l1 = luminance(c1.r, c1.g, c1.b);
  const l2 = luminance(c2.r, c2.g, c2.b);
  const lighter = Math.max(l1, l2), darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
};

const ColorCodeConverter = () => {
  const [hue, setHue] = useState(217);
  const [sat, setSat] = useState(91);
  const [lit, setLit] = useState(60);
  const [contrastBg, setContrastBg] = useState("#FFFFFF");

  const rgb = useMemo(() => hslToRgb(hue, sat, lit), [hue, sat, lit]);
  const hex = useMemo(() => rgbToHex(rgb.r, rgb.g, rgb.b), [rgb]);

  const formats = useMemo(() => ({
    HEX: hex,
    RGB: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
    HSL: `hsl(${hue}, ${sat}%, ${lit}%)`,
    "CSS Variable": `${hue} ${sat}% ${lit}%`,
    "RGBA": `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 1)`,
  }), [hex, rgb, hue, sat, lit]);

  const contrast = useMemo(() => {
    const bg = hexToRgb(contrastBg);
    const ratio = contrastRatio(rgb, bg);
    return {
      ratio: ratio.toFixed(2),
      aa: ratio >= 4.5,
      aaa: ratio >= 7,
      aaLarge: ratio >= 3,
    };
  }, [rgb, contrastBg]);

  // Color blindness simulation (simplified)
  const simulations = useMemo(() => {
    const { r, g, b } = rgb;
    return {
      Protanopia: rgbToHex(Math.round(0.567 * r + 0.433 * g), Math.round(0.558 * r + 0.442 * g), Math.round(0.242 * g + 0.758 * b)),
      Deuteranopia: rgbToHex(Math.round(0.625 * r + 0.375 * g), Math.round(0.7 * r + 0.3 * g), Math.round(0.3 * g + 0.7 * b)),
      Tritanopia: rgbToHex(Math.round(0.95 * r + 0.05 * g), Math.round(0.433 * g + 0.567 * b), Math.round(0.475 * g + 0.525 * b)),
    };
  }, [rgb]);

  const handleHexInput = (val: string) => {
    const cleaned = val.replace("#", "");
    if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
      const { r, g, b } = hexToRgb("#" + cleaned);
      const { h, s, l } = rgbToHsl(r, g, b);
      setHue(h); setSat(s); setLit(l);
    }
  };

  const copyFormat = (val: string) => { navigator.clipboard.writeText(val); toast.success("Copied!"); };

  return (
    <ToolPageLayout title="Color Code Converter" description="Convert colors between HEX, RGB, HSL with contrast checker and color blindness simulation" icon={Palette} colorClass="bg-tool-dev-web">
      <div className="space-y-6 py-6">
        {/* Visual color picker */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="h-32 rounded-xl border border-border" style={{ backgroundColor: hex }} />
            <div className="flex gap-2 items-center">
              <input type="color" value={hex} onChange={(e) => handleHexInput(e.target.value)} className="h-10 w-10 rounded cursor-pointer border-0" />
              <Input value={hex} onChange={(e) => handleHexInput(e.target.value)} className="font-mono flex-1" />
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex justify-between text-xs"><Label>Hue</Label><span className="text-muted-foreground font-mono">{hue}°</span></div>
                <Slider value={[hue]} onValueChange={([v]) => setHue(v)} min={0} max={360} step={1} />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs"><Label>Saturation</Label><span className="text-muted-foreground font-mono">{sat}%</span></div>
                <Slider value={[sat]} onValueChange={([v]) => setSat(v)} min={0} max={100} step={1} />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs"><Label>Lightness</Label><span className="text-muted-foreground font-mono">{lit}%</span></div>
                <Slider value={[lit]} onValueChange={([v]) => setLit(v)} min={0} max={100} step={1} />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {/* Formats */}
            <div className="rounded-xl border border-border overflow-hidden">
              {Object.entries(formats).map(([key, val]) => (
                <div key={key} className="flex items-center justify-between px-4 py-2.5 border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{key}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm text-foreground">{val}</span>
                    <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => copyFormat(val)}>Copy</Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Contrast checker */}
            <div className="rounded-xl border border-border p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Contrast Checker</span>
              </div>
              <div className="flex gap-2 items-center">
                <Label className="text-xs">Background:</Label>
                <input type="color" value={contrastBg} onChange={(e) => setContrastBg(e.target.value)} className="h-8 w-8 rounded cursor-pointer" />
                <Input value={contrastBg} onChange={(e) => setContrastBg(e.target.value)} className="font-mono text-sm flex-1" />
              </div>
              <div className="h-16 rounded-lg flex items-center justify-center text-lg font-bold" style={{ backgroundColor: contrastBg, color: hex }}>
                Sample Text
              </div>
              <div className="flex gap-2 flex-wrap">
                <span className="text-sm font-mono">{contrast.ratio}:1</span>
                <span className={cn("text-xs px-2 py-0.5 rounded-full", contrast.aa ? "bg-accent/10 text-accent" : "bg-destructive/10 text-destructive")}>AA {contrast.aa ? "Pass" : "Fail"}</span>
                <span className={cn("text-xs px-2 py-0.5 rounded-full", contrast.aaa ? "bg-accent/10 text-accent" : "bg-destructive/10 text-destructive")}>AAA {contrast.aaa ? "Pass" : "Fail"}</span>
                <span className={cn("text-xs px-2 py-0.5 rounded-full", contrast.aaLarge ? "bg-accent/10 text-accent" : "bg-destructive/10 text-destructive")}>AA Large {contrast.aaLarge ? "Pass" : "Fail"}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Color blindness simulation */}
        <div className="space-y-3">
          <span className="text-sm font-medium">Color Blindness Simulation</span>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="text-center">
              <div className="h-16 rounded-lg border border-border" style={{ backgroundColor: hex }} />
              <span className="text-xs text-muted-foreground mt-1 block">Normal</span>
            </div>
            {Object.entries(simulations).map(([name, color]) => (
              <div key={name} className="text-center">
                <div className="h-16 rounded-lg border border-border" style={{ backgroundColor: color }} />
                <span className="text-xs text-muted-foreground mt-1 block">{name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <HowToUseSection steps={["Use the color picker or HSL sliders to choose a color", "Copy any format (HEX, RGB, HSL, CSS Variable)", "Check contrast ratio against any background", "Preview color blindness simulations"]} />
      <FAQSection toolName="Color Code Converter" />
      <RelatedToolsGrid currentToolHref="/color-code-converter" />
    </ToolPageLayout>
  );
};

export default ColorCodeConverter;
