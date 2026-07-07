import { useState } from "react";
import { Zap } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "processing" | "done";

const OptimizePdf = () => {
  const { run } = useToolRun("optimize-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [originalSize, setOriginalSize] = useState(0);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setOriginalSize(f.size);
    setStage("processing");
    setProgress(10);

    const out = await run(async () => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      setProgress(30);
      const srcDoc = await PDFDocument.load(bytes);
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach((p) => newDoc.addPage(p));
      setProgress(70);
      return await newDoc.save({ useObjectStreams: true });
    }, { bytesIn: f.size, errorToast: "Failed to optimize this PDF" });

    if (out) {
      setResult(out);
      setProgress(100);
      setStage("done");
    } else {
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setOriginalSize(0); };

  return (
    <ToolPageLayout title="Optimize PDF" description="Optimize PDF for fast web viewing" icon={Zap} colorClass="bg-tool-optimize">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="Optimize for web and reduce file size" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Optimizing your PDF..." />}
      {stage === "done" && result && (
        <div className="space-y-4">
          <div className="flex justify-center gap-6 text-center">
            <div>
              <p className="text-xs text-muted-foreground">Original</p>
              <p className="font-display text-lg font-semibold text-foreground">{(originalSize / 1024).toFixed(0)} KB</p>
            </div>
            <div className="text-2xl text-muted-foreground">→</div>
            <div>
              <p className="text-xs text-muted-foreground">Optimized</p>
              <p className="font-display text-lg font-semibold text-primary">{(result.length / 1024).toFixed(0)} KB</p>
            </div>
          </div>
          <DownloadResult fileData={result} fileName={`optimized_${file?.name}`} onReset={handleReset} />
        </div>
      )}
    </ToolPageLayout>
  );
};

export default OptimizePdf;
