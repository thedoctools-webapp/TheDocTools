import { useState } from "react";
import { EyeOff } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { useHeavyTaskWorker } from "@/hooks/useHeavyTaskWorker";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const RemoveHiddenData = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const { run } = useHeavyTaskWorker();

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f); setStage("processing"); setProgress(20);
    try {
      const buf = await f.arrayBuffer();
      setProgress(50);
      const bytes = await run<Uint8Array>({
        op: "pdfRebuild",
        payload: buf,
        options: { stripMetadata: true, useObjectStreams: true },
      });
      setProgress(90);
      setResult(bytes);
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
