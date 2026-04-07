import { useState } from "react";
import { Trash2 } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const RemoveUnusedObjects = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [savings, setSavings] = useState(0);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f); setStage("processing"); setProgress(20);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach(p => newDoc.addPage(p));
      setProgress(70);
      const cleaned = await newDoc.save({ useObjectStreams: true });
      setSavings(Math.max(0, f.size - cleaned.length));
      setResult(cleaned);
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to clean PDF.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setSavings(0); };

  return (
    <ToolPageLayout title="Remove Unused Objects" description="Strip unused objects to reduce PDF size" icon={Trash2} colorClass="bg-tool-optimize">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Removing unused objects..." />}
      {stage === "done" && result && (
        <div className="space-y-4">
          <p className="text-center text-sm text-muted-foreground">Saved {(savings / 1024).toFixed(1)} KB</p>
          <DownloadResult fileData={result} fileName={`cleaned_${file?.name}`} onReset={handleReset} />
        </div>
      )}
    </ToolPageLayout>
  );
};

export default RemoveUnusedObjects;
