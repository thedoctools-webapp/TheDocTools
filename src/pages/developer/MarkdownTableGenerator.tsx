import { Table } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const generate = (csv: string): string => {
  const lines = csv.trim().split("\n").filter(Boolean);
  if (!lines.length) return "";
  const rows = lines.map(l => l.split(",").map(c => c.trim()));
  const cols = Math.max(...rows.map(r => r.length));
  rows.forEach(r => { while (r.length < cols) r.push(""); });
  const widths = Array(cols).fill(0).map((_, i) => Math.max(3, ...rows.map(r => r[i].length)));
  const fmt = (r: string[]) => "| " + r.map((c, i) => c.padEnd(widths[i])).join(" | ") + " |";
  const sep = "| " + widths.map(w => "-".repeat(w)).join(" | ") + " |";
  return [fmt(rows[0]), sep, ...rows.slice(1).map(fmt)].join("\n");
};

const MarkdownTableGenerator = () => (
  <DevToolLayout
    title="Markdown Table Generator"
    description="Convert CSV data into a formatted Markdown table"
    icon={Table}
    colorClass="bg-tool-dev-formatter"
    href="/markdown-table-generator"
    inputLabel="CSV Input"
    outputLabel="Markdown Table"
    inputPlaceholder="Name,Age,City\nAlice,30,NYC\nBob,25,LA"
    actionLabel="Generate"
    process={generate}
    liveProcess
  />
);

export default MarkdownTableGenerator;
