import { Hash } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const CsvRowCounter = () => (
  <DevToolLayout
    title="CSV Row Counter"
    description="Count rows, columns, and cells in CSV data"
    icon={Hash}
    colorClass="bg-tool-dev-text"
    href="/csv-row-counter"
    inputLabel="CSV Input"
    outputLabel="Statistics"
    inputPlaceholder="Paste your CSV data here..."
    actionLabel="Count Rows"
    process={(input) => {
      const lines = input.split("\n").filter(l => l.trim());
      const dataRows = lines.length > 1 ? lines.length - 1 : 0;
      const cols = lines[0]?.split(",").length || 0;
      const headers = lines[0]?.split(",").map(h => h.trim()) || [];
      return [
        `Total lines: ${lines.length}`,
        `Header row: 1`,
        `Data rows: ${dataRows}`,
        `Columns: ${cols}`,
        `Total cells: ${lines.length * cols}`,
        ``,
        `Column headers:`,
        ...headers.map((h, i) => `  ${i + 1}. ${h}`),
      ].join("\n");
    }}
    liveProcess
  />
);

export default CsvRowCounter;
