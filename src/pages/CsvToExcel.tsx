import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import * as XLSX from "xlsx";
import { csvToCells } from "@/tools/shared/sheetCells";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const CsvToExcel = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f); setStage("processing"); setProgress(20);
    try {
      const text = await f.text();
      setProgress(50);
      // Cells are read as written: codes, long IDs and dates stay text; only plain numbers become number cells.
      const { rows } = csvToCells(text);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), "Sheet1");
      const wbout = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
      setProgress(80);
      const blob = new Blob([wbout], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      setResultBlob(blob);
      setProgress(100); setStage("done");
    } catch (err) { console.error(err); toast.error("Failed to convert CSV to Excel."); setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResultBlob(null); setStage("upload"); };

  return (
    <ToolPageLayout title="CSV to Excel" description="Convert CSV files to Excel format" icon={FileSpreadsheet} colorClass="bg-role-data">
      {stage === "upload" && <FileUploadZone accept=".csv" onFilesSelected={handleFileSelected} label="Drop your CSV file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting to Excel..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName={`${file?.name?.replace(".csv", "")}.xlsx`} onReset={handleReset} />}
      <FAQSection toolName="CSV to Excel" />
      <RelatedToolsGrid currentToolHref="/csv-to-excel" />
    </ToolPageLayout>
  );
};

export default CsvToExcel;
