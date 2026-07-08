import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const CssTooltipGenerator = () => (<DevToolLayout title="CSS Tooltip Generator" description="Generate CSS-only tooltip styles" icon={Code} colorClass="bg-role-productivity" href="/css-tooltip-generator" inputLabel="Config (color | position)" outputLabel="CSS Code" inputPlaceholder="#333 | top" actionLabel="Generate"
  process={(input) => {
    const [color = "#333", pos = "top"] = input.split("|").map(s => s.trim());
    const isTop = pos === "top";
    return `[data-tooltip] {\n  position: relative;\n  cursor: pointer;\n}\n\n[data-tooltip]::after {\n  content: attr(data-tooltip);\n  position: absolute;\n  ${isTop ? "bottom: 100%; left: 50%; transform: translateX(-50%);" : "top: 100%; left: 50%; transform: translateX(-50%);"}\n  margin-${isTop ? "bottom" : "top"}: 8px;\n  padding: 6px 12px;\n  background: ${color};\n  color: white;\n  border-radius: 4px;\n  font-size: 14px;\n  white-space: nowrap;\n  opacity: 0;\n  pointer-events: none;\n  transition: opacity 0.2s;\n}\n\n[data-tooltip]:hover::after {\n  opacity: 1;\n}\n\n<!-- HTML -->\n<span data-tooltip="Hello!">Hover me</span>`;
  }} />);
export default CssTooltipGenerator;
