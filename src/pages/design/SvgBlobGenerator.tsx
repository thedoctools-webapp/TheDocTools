import { Sparkles } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const SvgBlobGenerator = () => (<DevToolLayout title="SVG Blob Generator" description="Generate random organic blob shapes" icon={Sparkles} colorClass="bg-role-productivity" href="/svg-blob-generator" inputLabel="Config (complexity | color)" outputLabel="SVG Code" inputPlaceholder="6 | #4ecdc4" actionLabel="Generate"
  process={(input) => {
    const [complexStr = "6", color = "#4ecdc4"] = input.split("|").map(s => s.trim());
    const points = parseInt(complexStr) || 6;
    const center = 150, radius = 100;
    const coords: [number, number][] = [];
    for (let i = 0; i < points; i++) {
      const angle = (i / points) * Math.PI * 2;
      const r = radius + (Math.random() - 0.5) * 60;
      coords.push([center + r * Math.cos(angle), center + r * Math.sin(angle)]);
    }
    let path = `M ${coords[0][0].toFixed(1)} ${coords[0][1].toFixed(1)}`;
    for (let i = 0; i < coords.length; i++) {
      const [x1, y1] = coords[i];
      const [x2, y2] = coords[(i + 1) % coords.length];
      const cx = (x1 + x2) / 2 + (Math.random() - 0.5) * 30;
      const cy = (y1 + y2) / 2 + (Math.random() - 0.5) * 30;
      path += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }
    path += " Z";
    return `<svg viewBox="0 0 300 300" xmlns="http://www.w3.org/2000/svg">\n  <path d="${path}" fill="${color}" />\n</svg>`;
  }} />);
export default SvgBlobGenerator;
