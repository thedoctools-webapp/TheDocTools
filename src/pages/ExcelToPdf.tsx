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
      const data = new Uint8Array(await f.arrayBuffer());
      const workbook = XLSX.read(data, { type: "array" });
      setProgress(40);

      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 30;

      workbook.SheetNames.forEach((sheetName, sheetIndex) => {
        if (sheetIndex > 0) doc.addPage();

        const sheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1 });

        doc.setFontSize(14);
        doc.setTextColor(0);
        doc.text(sheetName, margin, margin + 14);

        doc.setFontSize(8);
        let y = margin + 35;
        const colCount = Math.max(...jsonData.map((row) => (row as any[]).length), 1);
        const colWidth = Math.min((pageWidth - margin * 2) / colCount, 120);

        jsonData.forEach((row: any[], rowIndex) => {
          if (y > pageHeight - margin) {
            doc.addPage();
            y = margin + 14;
          }

          if (rowIndex === 0) {
            doc.setFillColor(240, 240, 240);
            doc.rect(margin, y - 10, colCount * colWidth, 14, "F");
            doc.setFont("helvetica", "bold");
          } else {
            doc.setFont("helvetica", "normal");
          }

          row.forEach((cell, colIndex) => {
            const cellText = String(cell ?? "").substring(0, 30);
            doc.text(cellText, margin + colIndex * colWidth + 4, y);
          });

          y += 14;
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
