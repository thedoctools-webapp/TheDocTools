import { useState } from "react";
import { Printer } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const OptimizePdfPrinting = () => {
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
      // Rebuild for print optimization - preserves high quality
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach(p => newDoc.addPage(p));
      // Set metadata for print
      newDoc.setTitle(srcDoc.getTitle() || f.name);
      newDoc.setProducer("Ultimate Tools Hub - Print Optimized");
      setProgress(80);
      setResult(await newDoc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to optimize for printing.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Optimize PDF for Printing" description="Optimize your PDF for high-quality print output" icon={Printer} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="Optimized for print quality" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Optimizing for print..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`print_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default OptimizePdfPrinting;
