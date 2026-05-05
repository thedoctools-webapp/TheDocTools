import { Table } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const generate = (csv: string): string => {
  const lines = csv.trim().split("\n").filter(Boolean);
  if (!lines.length) return "";
  const rows = lines.map(l => l.split(",").map(c => c.trim()));
  const cols = Math.max(...rows.map(r => r.length));
  rows.forEach(r => { while (r.length < cols) r.push(""); });
  const widths = Array(cols).fill(0).map((_, i) => Math.max(1, ...rows.map(r => r[i].length)));
  const border = "+" + widths.map(w => "-".repeat(w + 2)).join("+") + "+";
  const fmt = (r: string[]) => "| " + r.map((c, i) => c.padEnd(widths[i])).join(" | ") + " |";
  return [border, fmt(rows[0]), border, ...rows.slice(1).map(fmt), border].join("\n");
};

const AsciiTableGenerator = () => (
  <DevToolLayout
    title="ASCII Table Generator"
    description="Convert CSV into a plain-text ASCII table"
    icon={Table}
    colorClass="bg-tool-dev-formatter"
    href="/ascii-table-generator"
    inputLabel="CSV Input"
    outputLabel="ASCII Table"
    inputPlaceholder="Name,Score\nAlice,98\nBob,72"
    actionLabel="Generate"
    process={generate}
    liveProcess
  />
);

export default AsciiTableGenerator;
