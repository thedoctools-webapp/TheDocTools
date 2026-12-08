import { Table } from "lucide-react";
import { parseDelimited } from "@/tools/shared/csvText";
import DevToolLayout from "@/components/DevToolLayout";

// Quote-aware CSV reading (a comma inside quotes stays in its cell); "|" and line breaks are escaped so a cell cannot break the table.
const cell = (value: string) => value.trim().replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");

const generate = (csv: string): string => {
  if (!csv.trim()) return "";
  const rows = parseDelimited(csv).filter((row) => row.some((value) => value.trim() !== "")).map((row) => row.map(cell));
  if (!rows.length) return "";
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
    colorClass="bg-role-dev"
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
