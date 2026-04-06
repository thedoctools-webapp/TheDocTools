import { AlignLeft } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const TextColumnFormatter = () => (
  <DevToolLayout
    title="Text Column Formatter"
    description="Align text into evenly spaced columns"
    icon={AlignLeft}
    colorClass="bg-tool-dev-text"
    href="/text-column-formatter"
    inputLabel="Input (tab or comma separated)"
    outputLabel="Formatted Columns"
    inputPlaceholder="Name,Age,City\nJohn,30,NYC\nJane,25,LA"
    actionLabel="Format Columns"
    process={(input) => {
      const lines = input.split("\n").map(l => l.split(/[,\t]/));
      const maxCols = Math.max(...lines.map(l => l.length));
      const widths: number[] = [];
      for (let c = 0; c < maxCols; c++) {
        widths[c] = Math.max(...lines.map(l => (l[c]?.trim() || "").length));
      }
      return lines.map(cols => cols.map((c, i) => (c?.trim() || "").padEnd(widths[i] || 0)).join("  ")).join("\n");
    }}
    liveProcess
  />
);

export default TextColumnFormatter;
