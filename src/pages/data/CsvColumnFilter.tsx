import { ListFilter } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const CsvColumnFilter = () => (
  <DevToolLayout
    title="CSV Column Filter"
    description="Keep only selected columns from CSV data"
    icon={ListFilter}
    colorClass="bg-tool-dev-text"
    href="/csv-column-filter"
    inputLabel="CSV Input"
    outputLabel="Filtered CSV"
    inputPlaceholder="Paste CSV data. Use columns 1,3,5 format in first processing..."
    actionLabel="Keep First 3 Columns"
    process={(input) => {
      const lines = input.split("\n");
      return lines.map(line => {
        const cols = line.split(",");
        return cols.slice(0, 3).join(",");
      }).join("\n");
    }}
    showSizeStats
    liveProcess
  />
);

export default CsvColumnFilter;
