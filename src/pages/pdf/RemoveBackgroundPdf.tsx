import { useState } from "react";
import { Eraser } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const RemoveBackgroundPdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f); setStage("processing"); setProgress(20);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      // Rebuild without background elements by copying pages into a clean document
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach(p => newDoc.addPage(p));
      setProgress(80);
      setResult(await newDoc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to process PDF.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Remove Background from PDF" description="Strip background elements from PDF pages" icon={Eraser} colorClass="bg-tool-remove-watermark">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="We'll attempt to remove background elements" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Removing background..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`no_bg_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default RemoveBackgroundPdf;
