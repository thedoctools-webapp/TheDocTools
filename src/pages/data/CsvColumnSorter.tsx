import { ArrowUpDown } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const CsvColumnSorter = () => (
  <DevToolLayout
    title="CSV Column Sorter"
    description="Sort CSV data by a specific column"
    icon={ArrowUpDown}
    colorClass="bg-tool-dev-text"
    href="/csv-column-sorter"
    inputLabel="CSV Input"
    outputLabel="Sorted CSV"
    inputPlaceholder="Paste CSV data (first row is header)..."
    actionLabel="Sort by First Column"
    process={(input) => {
      const lines = input.split("\n").filter(l => l.trim());
      if (lines.length < 2) return input;
      const header = lines[0];
      const rows = lines.slice(1);
      rows.sort((a, b) => {
        const va = a.split(",")[0]?.trim() || "";
        const vb = b.split(",")[0]?.trim() || "";
        return isNaN(Number(va)) ? va.localeCompare(vb) : Number(va) - Number(vb);
      });
      return [header, ...rows].join("\n");
    }}
    showSizeStats
    liveProcess
  />
);

export default CsvColumnSorter;
