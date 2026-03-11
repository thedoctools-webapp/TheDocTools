import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import * as XLSX from "xlsx";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const ExcelToCsv = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f); setStage("processing"); setProgress(20);
    try {
      const data = new Uint8Array(await f.arrayBuffer());
      setProgress(50);
      const workbook = XLSX.read(data, { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const csv = XLSX.utils.sheet_to_csv(firstSheet);
      setProgress(80);
      const blob = new Blob([csv], { type: "text/csv" });
      setResultBlob(blob);
      setProgress(100); setStage("done");
    } catch (err) { console.error(err); toast.error("Failed to convert Excel to CSV."); setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResultBlob(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Excel to CSV" description="Convert Excel spreadsheets to CSV format" icon={FileSpreadsheet} colorClass="bg-tool-excel-csv">
      {stage === "upload" && <FileUploadZone accept=".xlsx,.xls" onFilesSelected={handleFileSelected} label="Drop your Excel file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting to CSV..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName={`${file?.name?.replace(/\.(xlsx|xls)$/i, "")}.csv`} onReset={handleReset} />}
      <FAQSection toolName="Excel to CSV" />
      <RelatedToolsGrid currentToolHref="/excel-to-csv" />
    </ToolPageLayout>
  );
};

export default ExcelToCsv;
