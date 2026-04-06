import { Trash2 } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const CsvDuplicateRemover = () => (
  <DevToolLayout
    title="CSV Duplicate Row Remover"
    description="Remove duplicate rows from CSV data"
    icon={Trash2}
    colorClass="bg-tool-dev-text"
    href="/csv-duplicate-remover"
    inputLabel="CSV Input"
    outputLabel="Deduplicated CSV"
    inputPlaceholder="Paste your CSV data here..."
    actionLabel="Remove Duplicates"
    process={(input) => {
      const lines = input.split("\n");
      if (lines.length === 0) return "";
      const seen = new Set<string>();
      const result: string[] = [];
      lines.forEach((line, i) => {
        const trimmed = line.trim();
        if (i === 0 || !seen.has(trimmed)) {
          seen.add(trimmed);
          result.push(line);
        }
      });
      return result.join("\n");
    }}
    showSizeStats
    liveProcess
  />
);

export default CsvDuplicateRemover;
