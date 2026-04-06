import { Ruler } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const CssUnitConverter = () => (
  <DevToolLayout
    title="CSS Unit Converter"
    description="Convert between px, rem, em, vw, vh, and pt units"
    icon={Ruler}
    colorClass="bg-tool-dev-web"
    href="/css-unit-converter"
    inputLabel="Value (e.g. 16px)"
    outputLabel="Conversions"
    inputPlaceholder="Enter a CSS value like 16px, 1rem, 12pt..."
    actionLabel="Convert"
    process={(input) => {
      const match = input.trim().match(/^([\d.]+)\s*(px|rem|em|pt|vw|vh)$/i);
      if (!match) return "Enter a value with unit, e.g. 16px, 1rem, 12pt";
      const val = parseFloat(match[1]);
      const unit = match[2].toLowerCase();
      const baseFontSize = 16;
      let px = val;
      if (unit === "rem" || unit === "em") px = val * baseFontSize;
      else if (unit === "pt") px = val * (96 / 72);
      else if (unit === "vw") px = val * (1920 / 100);
      else if (unit === "vh") px = val * (1080 / 100);
      return [
        `${px.toFixed(2)}px`,
        `${(px / baseFontSize).toFixed(4)}rem`,
        `${(px / baseFontSize).toFixed(4)}em`,
        `${(px * 72 / 96).toFixed(2)}pt`,
        `${(px / 19.2).toFixed(4)}vw (based on 1920px viewport)`,
        `${(px / 10.8).toFixed(4)}vh (based on 1080px viewport)`,
      ].join("\n");
    }}
    liveProcess
  />
);

export default CssUnitConverter;
