import { useState } from "react";
import { Table } from "lucide-react";
import { jsPDF } from "jspdf";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";
import { useHeavyTaskWorker } from "@/hooks/useHeavyTaskWorker";

type Stage = "upload" | "processing" | "done";

const ExcelToPdf = () => {
  const { run } = useToolRun("excel-to-pdf");
  const { run: runWorker } = useHeavyTaskWorker();
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setStage("processing");
    setProgress(10);

    const out = await run(async () => {
      const buf = await f.arrayBuffer();
      const sheets = await runWorker<{ name: string; rows: unknown[][] }[]>({
        op: "xlsxParseSheets",
        payload: buf,
      });
      setProgress(40);

      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 30;

      sheets.forEach(({ name: sheetName, rows: jsonData }, sheetIndex) => {
        if (sheetIndex > 0) doc.addPage();

        doc.setFontSize(14);
        doc.setTextColor(0);
        doc.text(sheetName, margin, margin + 14);

        doc.setFontSize(8);
        let y = margin + 35;
        const colCount = Math.max(...jsonData.map((row) => (row as unknown[]).length), 1);
        const colWidth = Math.min((pageWidth - margin * 2) / colCount, 120);

        jsonData.forEach((row, rowIndex) => {
          const cells = row as unknown[];
          doc.setFont("helvetica", rowIndex === 0 ? "bold" : "normal");
          // Every cell is wrapped inside its column, never cut short; the row is as tall as its longest cell.
          const wrapped = cells.map((cell) => doc.splitTextToSize(String(cell ?? ""), colWidth - 8) as string[]);
          const lineCount = Math.max(1, ...wrapped.map((lines) => lines.length));
          const rowHeight = lineCount * 10 + 4;
          if (y + rowHeight > pageHeight - margin && y > margin + 14) {
            doc.addPage();
            y = margin + 14;
          }
          if (rowIndex === 0) {
            doc.setFillColor(240, 240, 240);
            doc.rect(margin, y - 10, colCount * colWidth, rowHeight, "F");
          }
          wrapped.forEach((lines, colIndex) => {
            lines.forEach((line, k) => doc.text(line, margin + colIndex * colWidth + 4, y + k * 10));
          });
          y += rowHeight;
        });
      });

      setProgress(90);
      const pdfOutput = doc.output("arraybuffer");
      setProgress(100);
      return new Uint8Array(pdfOutput);
    }, { bytesIn: f.size, errorToast: "Failed to convert this spreadsheet. Ensure it's a valid Excel file." });

    if (out) {
      setResult(out);
      setStage("done");
    } else {
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageShell specs={{ input: "XLSX, XLS", output: "PDF", maxSize: "50 MB" }} title="Excel to PDF" description="Convert spreadsheets to PDF format" icon={Table} colorClass="bg-role-document">
      {stage === "upload" && (
        <FileUploadZone accept=".xlsx,.xls,.csv" onFilesSelected={handleFileSelected} label="Drop your Excel file here" sublabel="Upload .XLSX, .XLS, or .CSV files" />
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting spreadsheet to PDF..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`${file?.name?.replace(/\.(xlsx?|csv)/i, "") || "spreadsheet"}.pdf`} onReset={handleReset} />}
    </ToolPageShell>
  );
};

export default ExcelToPdf;
