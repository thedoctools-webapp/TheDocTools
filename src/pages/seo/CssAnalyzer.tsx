import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const CssAnalyzer = () => (
  <DevToolLayout title="CSS Analyzer" description="Analyze CSS for selectors, properties, and stats" icon={Code} colorClass="bg-role-dev" href="/css-analyzer"
    inputLabel="CSS Code" outputLabel="Analysis" inputLanguage="css" inputPlaceholder="body { color: red; }\n.card { padding: 1rem; }" actionLabel="Analyze"
    process={(input) => {
      const selectors = (input.match(/[^{}]+(?=\{)/g) || []).map(s => s.trim()).filter(Boolean);
      const properties = (input.match(/[\w-]+\s*:/g) || []).map(p => p.replace(":", "").trim());
      const colors = input.match(/#[0-9a-fA-F]{3,8}|rgb[a]?\([^)]+\)|hsl[a]?\([^)]+\)/g) || [];
      const mediaQueries = (input.match(/@media[^{]+/g) || []);
      const propFreq: Record<string, number> = Object.create(null);
      properties.forEach(p => { propFreq[p] = (propFreq[p] || 0) + 1; });
      const sorted = Object.entries(propFreq).sort((a, b) => b[1] - a[1]).slice(0, 15);
      return `CSS Analysis\n${"─".repeat(30)}\nSelectors: ${selectors.length}\nProperties: ${properties.length}\nColors: ${colors.length}\nMedia Queries: ${mediaQueries.length}\nFile size: ${input.length} chars\n\nTop Properties:\n${sorted.map(([p, c]) => `  ${p}: ${c}x`).join("\n")}\n\nColors Found:\n${[...new Set(colors)].join("\n")}`;
    }} showSizeStats />
);
export default CssAnalyzer;
