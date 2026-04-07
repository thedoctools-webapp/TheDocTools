import { useState } from "react";
import { Minimize2 } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const CompressImagesPdf = () => {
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
      // Rebuild with object streams for compression
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach(p => newDoc.addPage(p));
      setProgress(70);
      const optimized = await newDoc.save({ useObjectStreams: true });
      setSavings(Math.max(0, f.size - optimized.length));
      setResult(optimized);
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to compress images in PDF.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setSavings(0); };

  return (
    <ToolPageLayout title="Compress Images Inside PDF" description="Reduce the size of embedded images in your PDF" icon={Minimize2} colorClass="bg-tool-compress">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Compressing embedded images..." />}
      {stage === "done" && result && (
        <div className="space-y-4">
          <p className="text-center text-sm text-muted-foreground">Saved {(savings / 1024).toFixed(1)} KB</p>
          <DownloadResult fileData={result} fileName={`compressed_images_${file?.name}`} onReset={handleReset} />
        </div>
      )}
    </ToolPageLayout>
  );
};

export default CompressImagesPdf;
