import { Layers } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const ShadowLayerGenerator = () => (<DevToolLayout title="Shadow Layer Generator" description="Generate multi-layer CSS shadows" icon={Layers} colorClass="bg-role-productivity" href="/shadow-layer-generator" inputLabel="Layers (count | color)" outputLabel="CSS Code" inputPlaceholder="5 | #4ecdc4" actionLabel="Generate"
  process={(input) => {
    const [countStr = "5", color = "#4ecdc4"] = input.split("|").map(s => s.trim());
    const count = Math.min(parseInt(countStr) || 5, 10);
    const shadows: string[] = [];
    for (let i = 1; i <= count; i++) {
      const offset = i * 2;
      const blur = i * 4;
      const opacity = (0.3 - (i * 0.03)).toFixed(2);
      shadows.push(`${offset}px ${offset}px ${blur}px ${color}${Math.round(parseFloat(opacity) * 255).toString(16).padStart(2, "0")}`);
    }
    return `.shadow-layered {\n  box-shadow:\n    ${shadows.join(",\n    ")};\n}`;
  }} liveProcess />);
export default ShadowLayerGenerator;
