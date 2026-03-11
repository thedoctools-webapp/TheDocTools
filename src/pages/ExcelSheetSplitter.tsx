import { useState } from "react";
import { Split } from "lucide-react";
import * as XLSX from "xlsx";
import JSZip from "jszip";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const ExcelSheetSplitter = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f); setStage("processing"); setProgress(20);
    try {
      const data = new Uint8Array(await f.arrayBuffer());
      const workbook = XLSX.read(data, { type: "array" });
      setProgress(40);
      if (workbook.SheetNames.length <= 1) {
        toast.error("This workbook has only one sheet. Nothing to split.");
        setStage("upload"); return;
      }
      const zip = new JSZip();
      workbook.SheetNames.forEach((name, i) => {
        const newWb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(newWb, workbook.Sheets[name], name);
        const wbout = XLSX.write(newWb, { bookType: "xlsx", type: "array" });
        zip.file(`${name}.xlsx`, wbout);
        setProgress(40 + Math.round(((i + 1) / workbook.SheetNames.length) * 50));
      });
      const blob = await zip.generateAsync({ type: "blob" });
      setResultBlob(blob);
      setProgress(100); setStage("done");
    } catch (err) { console.error(err); toast.error("Failed to split Excel sheets."); setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResultBlob(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Excel Sheet Splitter" description="Split multi-sheet workbooks into separate files" icon={Split} colorClass="bg-tool-sheet-split">
      {stage === "upload" && <FileUploadZone accept=".xlsx,.xls" onFilesSelected={handleFileSelected} label="Drop your Excel file here" sublabel="Each sheet will become a separate file" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Splitting sheets..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName={`split_${file?.name?.replace(/\.(xlsx|xls)$/i, "")}.zip`} onReset={handleReset} />}
      <FAQSection toolName="Excel Sheet Splitter" />
      <RelatedToolsGrid currentToolHref="/excel-sheet-splitter" />
    </ToolPageLayout>
  );
};

export default ExcelSheetSplitter;
