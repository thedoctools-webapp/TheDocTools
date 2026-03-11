import { useState } from "react";
import { FileText } from "lucide-react";
import * as XLSX from "xlsx";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const ExcelToJson = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f); setStage("processing"); setProgress(20);
    try {
      const data = new Uint8Array(await f.arrayBuffer());
      setProgress(50);
      const workbook = XLSX.read(data, { type: "array" });
      const result: Record<string, unknown[]> = {};
      workbook.SheetNames.forEach((name) => {
        result[name] = XLSX.utils.sheet_to_json(workbook.Sheets[name]);
      });
      const json = JSON.stringify(result, null, 2);
      setProgress(80);
      const blob = new Blob([json], { type: "application/json" });
      setResultBlob(blob);
      setPreview(json.slice(0, 500));
      setProgress(100); setStage("done");
    } catch (err) { console.error(err); toast.error("Failed to convert Excel to JSON."); setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResultBlob(null); setPreview(""); setStage("upload"); };

  return (
    <ToolPageLayout title="Excel to JSON" description="Convert spreadsheet data to JSON format" icon={FileText} colorClass="bg-tool-excel-json">
      {stage === "upload" && <FileUploadZone accept=".xlsx,.xls" onFilesSelected={handleFileSelected} label="Drop your Excel file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting to JSON..." />}
      {stage === "done" && resultBlob && (
        <div>
          <DownloadResultFile blob={resultBlob} fileName={`${file?.name?.replace(/\.(xlsx|xls)$/i, "")}.json`} onReset={handleReset} />
          {preview && <pre className="mt-6 rounded-lg border bg-card p-4 text-xs text-muted-foreground max-h-48 overflow-auto">{preview}</pre>}
        </div>
      )}
      <FAQSection toolName="Excel to JSON" />
      <RelatedToolsGrid currentToolHref="/excel-to-json" />
    </ToolPageLayout>
  );
};

export default ExcelToJson;
