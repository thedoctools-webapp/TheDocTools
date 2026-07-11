import { useState } from "react";
import { Printer } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { useHeavyTaskWorker } from "@/hooks/useHeavyTaskWorker";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const OptimizePdfPrinting = () => {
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
        options: {
          title: f.name,
          producer: "Ultimate Tools Hub - Print Optimized",
          useObjectStreams: true,
        },
      });
      setProgress(90);
      setResult(bytes);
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
