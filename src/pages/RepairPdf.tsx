import { useState } from "react";
import { Wrench } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const RepairPdf = () => {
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

    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      setProgress(30);
      // Load with repair attempt - pdf-lib re-parses and rebuilds the PDF structure
      const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      setProgress(50);
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach((p) => newDoc.addPage(p));
      setProgress(80);
      const pdfBytes = await newDoc.save();
      setResult(pdfBytes);
      setProgress(100);
      setStage("done");
    } catch (err) {
      console.error("Repair failed:", err);
      toast.error("Could not repair this PDF. The file may be too severely damaged.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Repair PDF" description="Fix broken or corrupted PDF files" icon={Wrench} colorClass="bg-tool-repair">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="We'll try to repair and rebuild it" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Repairing your PDF..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`repaired_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default RepairPdf;
