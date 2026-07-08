import { useState } from "react";
import { Unlock } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const RemovePdfRestrictions = () => {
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
      setResult(await newDoc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to remove restrictions. The PDF may require a password.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Remove PDF Restrictions" description="Remove editing, printing, and copying restrictions" icon={Unlock} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your restricted PDF here" sublabel="We'll rebuild it without restrictions" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Removing restrictions..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`unrestricted_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default RemovePdfRestrictions;
