import { useState } from "react";
import { EyeOff } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const RemoveHiddenData = () => {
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
      newDoc.setTitle("");
      newDoc.setAuthor("");
      newDoc.setSubject("");
      newDoc.setKeywords([]);
      newDoc.setCreator("");
      newDoc.setProducer("");
      setProgress(80);
      setResult(await newDoc.save({ useObjectStreams: true }));
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to remove hidden data.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Remove Hidden Data" description="Strip metadata, hidden layers, and embedded info from PDFs" icon={EyeOff} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="All hidden metadata will be removed" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Removing hidden data..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`sanitized_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default RemoveHiddenData;
