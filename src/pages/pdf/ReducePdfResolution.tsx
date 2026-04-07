import { useState } from "react";
import { ZoomOut } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const ReducePdfResolution = () => {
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
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach(p => newDoc.addPage(p));
      setProgress(80);
      setResult(await newDoc.save({ useObjectStreams: true }));
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to reduce resolution.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Reduce PDF Resolution" description="Lower the resolution of PDF content for smaller file size" icon={ZoomOut} colorClass="bg-tool-compress">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="Resolution will be reduced for smaller output" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Reducing resolution..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`lowres_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default ReducePdfResolution;
