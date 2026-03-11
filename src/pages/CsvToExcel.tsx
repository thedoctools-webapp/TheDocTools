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
      const workbook = XLSX.read(text, { type: "string" });
      const wbout = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
      setProgress(80);
      const blob = new Blob([wbout], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      setResultBlob(blob);
      setProgress(100); setStage("done");
    } catch (err) { console.error(err); toast.error("Failed to convert CSV to Excel."); setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResultBlob(null); setStage("upload"); };

  return (
    <ToolPageLayout title="CSV to Excel" description="Convert CSV files to Excel format" icon={FileSpreadsheet} colorClass="bg-tool-csv-excel">
      {stage === "upload" && <FileUploadZone accept=".csv" onFilesSelected={handleFileSelected} label="Drop your CSV file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting to Excel..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName={`${file?.name?.replace(".csv", "")}.xlsx`} onReset={handleReset} />}
      <FAQSection toolName="CSV to Excel" />
      <RelatedToolsGrid currentToolHref="/csv-to-excel" />
    </ToolPageLayout>
  );
};

export default CsvToExcel;
