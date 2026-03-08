import { useState } from "react";
import { Minimize2 } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

type Stage = "upload" | "options" | "processing" | "done";

const CompressPdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [quality, setQuality] = useState(50);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [originalSize, setOriginalSize] = useState(0);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setOriginalSize(f.size);
    setStage("options");
  };

  const handleCompress = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(10);

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setProgress(30);

      const srcDoc = await PDFDocument.load(bytes);
      setProgress(50);

      // Create a new document and copy pages - this strips unused objects
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach((page) => newDoc.addPage(page));

      setProgress(70);

      // Copy metadata
      newDoc.setTitle(srcDoc.getTitle() || "");
      newDoc.setAuthor(srcDoc.getAuthor() || "");

      setProgress(85);

      // Save with options based on quality level
      // Lower quality = more aggressive stripping
      const pdfBytes = await newDoc.save({
        useObjectStreams: quality < 70,
        addDefaultPage: false,
      });

      setProgress(100);
      setResult(pdfBytes);
      setStage("done");
    } catch (err) {
      console.error("Compress failed:", err);
      setStage("options");
    }
  };

  const handleReset = () => {
    setFile(null);
    setResult(null);
    setStage("upload");
    setOriginalSize(0);
    setProgress(0);
  };

  const qualityLabel = quality < 30 ? "Maximum compression" : quality < 60 ? "Balanced" : "Best quality";

  return (
    <ToolPageLayout
      title="Compress PDF"
      description="Reduce file size without losing quality"
      icon={Minimize2}
      colorClass="bg-tool-compress"
    >
      {stage === "upload" && (
        <FileUploadZone
          accept=".pdf"
          onFilesSelected={handleFileSelected}
          label="Drop your PDF file here"
          sublabel="Upload a PDF to compress"
        />
      )}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-6">
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">{file?.name}</strong> — {(originalSize / 1024).toFixed(0)} KB
            </p>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">Compression level</span>
                <span className="text-sm text-muted-foreground">{qualityLabel}</span>
              </div>
              <Slider
                value={[quality]}
                onValueChange={(v) => setQuality(v[0])}
                min={10}
                max={90}
                step={10}
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Smaller file</span>
                <span>Better quality</span>
              </div>
            </div>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleCompress} size="lg">Compress PDF</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Compressing your PDF..." />}
      {stage === "done" && result && (
        <div className="space-y-4">
          <div className="flex justify-center gap-6 text-center">
            <div>
              <p className="text-xs text-muted-foreground">Original</p>
              <p className="font-display text-lg font-semibold text-foreground">{(originalSize / 1024).toFixed(0)} KB</p>
            </div>
            <div className="text-2xl text-muted-foreground">→</div>
            <div>
              <p className="text-xs text-muted-foreground">Compressed</p>
              <p className="font-display text-lg font-semibold text-primary">{(result.length / 1024).toFixed(0)} KB</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Saved</p>
              <p className="font-display text-lg font-semibold text-tool-compress">
                {Math.max(0, ((1 - result.length / originalSize) * 100)).toFixed(0)}%
              </p>
            </div>
          </div>
          <DownloadResult fileData={result} fileName={`compressed_${file?.name || "output.pdf"}`} onReset={handleReset} />
        </div>
      )}
    </ToolPageLayout>
  );
};

export default CompressPdf;
