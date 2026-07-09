import { useState } from "react";
import { Merge } from "lucide-react";
import * as XLSX from "xlsx";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { toast } from "sonner";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";

type Stage = "upload" | "processing" | "done";

const ExcelSheetMerger = () => {
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const { check } = useDuplicateDetector();

  const handleFilesSelected = async (files: File[]) => {
    check(files);
    if (files.length < 2) { toast.error("Please select at least 2 Excel files to merge."); return; }
    setStage("processing"); setProgress(10);
    try {
      const mergedWb = XLSX.utils.book_new();
      for (let i = 0; i < files.length; i++) {
        const data = new Uint8Array(await files[i].arrayBuffer());
        const wb = XLSX.read(data, { type: "array" });
        wb.SheetNames.forEach((name) => {
          let sheetName = name;
          let counter = 1;
          while (mergedWb.SheetNames.includes(sheetName)) {
            sheetName = `${name}_${counter++}`;
          }
          XLSX.utils.book_append_sheet(mergedWb, wb.Sheets[name], sheetName.slice(0, 31));
        });
        setProgress(10 + Math.round(((i + 1) / files.length) * 80));
      }
      const wbout = XLSX.write(mergedWb, { bookType: "xlsx", type: "array" });
      const blob = new Blob([wbout], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      setResultBlob(blob);
      setProgress(100); setStage("done");
    } catch (err) { console.error(err); toast.error("Failed to merge Excel files."); setStage("upload"); }
  };

  const handleReset = () => { setResultBlob(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Excel Sheet Merger" description="Merge multiple Excel files into one workbook" icon={Merge} colorClass="bg-role-data">
      {stage === "upload" && <FileUploadZone accept=".xlsx,.xls" multiple maxFiles={20} onFilesSelected={handleFilesSelected} label="Drop multiple Excel files here" sublabel="All sheets will be combined into one workbook" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Merging Excel files..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName="merged_workbook.xlsx" onReset={handleReset} />}
      <FAQSection toolName="Excel Sheet Merger" />
      <RelatedToolsGrid currentToolHref="/excel-sheet-merger" />
    </ToolPageLayout>
  );
};

export default ExcelSheetMerger;
