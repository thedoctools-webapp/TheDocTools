import { Grid3X3 } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const SvgPatternGenerator = () => (<DevToolLayout title="SVG Pattern Generator" description="Generate repeating SVG patterns" icon={Grid3X3} colorClass="bg-role-productivity" href="/svg-pattern-generator" inputLabel="Config (size | color | type)" outputLabel="SVG Code" inputPlaceholder="20 | #4ecdc4 | dots" actionLabel="Generate"
  process={(input) => {
    const [sizeStr = "20", color = "#4ecdc4", type = "dots"] = input.split("|").map(s => s.trim());
    const size = parseInt(sizeStr) || 20;
    let pattern = "";
    if (type === "lines") pattern = `<line x1="0" y1="0" x2="${size}" y2="${size}" stroke="${color}" stroke-width="1"/>`;
    else if (type === "grid") pattern = `<rect width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="0.5"/>`;
    else pattern = `<circle cx="${size/2}" cy="${size/2}" r="${size/6}" fill="${color}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">\n  <defs>\n    <pattern id="p" width="${size}" height="${size}" patternUnits="userSpaceOnUse">\n      ${pattern}\n    </pattern>\n  </defs>\n  <rect width="100%" height="100%" fill="url(#p)"/>\n</svg>`;
  }} />);
export default SvgPatternGenerator;
