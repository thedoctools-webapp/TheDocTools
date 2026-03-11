import { useState } from "react";
import { ListFilter } from "lucide-react";
import * as XLSX from "xlsx";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface FormulaEntry { sheet: string; cell: string; formula: string; }

type Stage = "upload" | "processing" | "done";

const ExcelFormulaExtractor = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [formulas, setFormulas] = useState<FormulaEntry[]>([]);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f); setStage("processing"); setProgress(20);
    try {
      const data = new Uint8Array(await f.arrayBuffer());
      const workbook = XLSX.read(data, { type: "array", cellFormula: true });
      setProgress(50);
      const entries: FormulaEntry[] = [];
      workbook.SheetNames.forEach((name) => {
        const sheet = workbook.Sheets[name];
        Object.entries(sheet).forEach(([cell, val]) => {
          if (cell.startsWith("!")) return;
          const v = val as XLSX.CellObject;
          if (v.f) entries.push({ sheet: name, cell, formula: v.f });
        });
      });
      setFormulas(entries);
      setProgress(80);
      // Generate CSV of formulas
      const csv = "Sheet,Cell,Formula\n" + entries.map((e) => `"${e.sheet}","${e.cell}","=${e.formula}"`).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      setResultBlob(blob);
      setProgress(100); setStage("done");
      if (entries.length === 0) toast.info("No formulas found in this spreadsheet.");
    } catch (err) { console.error(err); toast.error("Failed to extract formulas."); setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setFormulas([]); setResultBlob(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Excel Formula Extractor" description="Find and list all formulas in a spreadsheet" icon={ListFilter} colorClass="bg-tool-formula">
      {stage === "upload" && <FileUploadZone accept=".xlsx,.xls" onFilesSelected={handleFileSelected} label="Drop your Excel file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Extracting formulas..." />}
      {stage === "done" && (
        <div>
          {resultBlob && <DownloadResultFile blob={resultBlob} fileName={`formulas_${file?.name?.replace(/\.(xlsx|xls)$/i, "")}.csv`} onReset={handleReset} />}
          {formulas.length > 0 && (
            <div className="mt-6 rounded-lg border bg-card overflow-hidden">
              <div className="max-h-64 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted sticky top-0"><tr><th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Sheet</th><th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Cell</th><th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Formula</th></tr></thead>
                  <tbody>{formulas.map((e, i) => (<tr key={i} className="border-t"><td className="px-3 py-1.5 text-foreground">{e.sheet}</td><td className="px-3 py-1.5 font-mono text-foreground">{e.cell}</td><td className="px-3 py-1.5 font-mono text-muted-foreground">={e.formula}</td></tr>))}</tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
      <FAQSection toolName="Excel Formula Extractor" />
      <RelatedToolsGrid currentToolHref="/excel-formula-extractor" />
    </ToolPageLayout>
  );
};

export default ExcelFormulaExtractor;
