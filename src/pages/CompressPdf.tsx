import { useState } from "react";
import { Minimize2 } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

type Stage = "upload" | "options" | "processing" | "done";

const CompressPdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [quality, setQuality] = useState(50);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [originalSize, setOriginalSize] = useState(0);
  const [progressMsg, setProgressMsg] = useState("Compressing...");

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
    setProgress(5);

    // Map quality slider (10–90) to jpeg quality (0.3–0.92) and render scale (0.8–1.5)
    const jpegQuality = 0.3 + (quality / 90) * 0.62;        // 0.30 – 0.92
    const renderScale = 0.8 + (quality / 90) * 0.7;         // 0.80 – 1.50

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());

      // Render each page via pdf.js at reduced scale and re-embed as JPEG
      setProgressMsg("Loading PDF...");
      const pdfJs = await pdfjsLib.getDocument({ data: bytes }).promise;
      const totalPages = pdfJs.numPages;
      setProgress(10);

      const newDoc = await PDFDocument.create();

      for (let i = 1; i <= totalPages; i++) {
        setProgressMsg(`Compressing page ${i} of ${totalPages}...`);
        const page = await pdfJs.getPage(i);
        const viewport = page.getViewport({ scale: renderScale });

        const canvas = document.createElement("canvas");
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext("2d")!;

        // White background (JPEG doesn't support transparency)
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport, canvas }).promise;

        // Convert to JPEG blob
        const blob: Blob = await new Promise((resolve) =>
          canvas.toBlob((b) => resolve(b!), "image/jpeg", jpegQuality)
        );
        const imgBytes = new Uint8Array(await blob.arrayBuffer());

        // Embed as JPEG page in new PDF
        const jpgImage = await newDoc.embedJpg(imgBytes);
        const newPage = newDoc.addPage([viewport.width, viewport.height]);
        newPage.drawImage(jpgImage, {
          x: 0,
          y: 0,
          width: viewport.width,
          height: viewport.height,
        });

        setProgress(10 + Math.round((i / totalPages) * 85));
      }

      setProgressMsg("Saving PDF...");
      const pdfBytes = await newDoc.save({ useObjectStreams: true });
      setProgress(100);
      setResult(pdfBytes);
      setStage("done");
    } catch (err) {
      console.error("Compress failed:", err);
      toast.error("Failed to compress this PDF. Please try another file.");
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
      description="Reduce file size by re-rendering pages at lower quality"
      icon={Minimize2}
      colorClass="bg-tool-compress"
    >
      {stage === "upload" && (
        <FileUploadZone
          accept=".pdf"
          onFilesSelected={handleFileSelected}
          label="Drop your PDF file here"
          sublabel="Pages are re-rendered as compressed JPEGs for real size reduction"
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
                <span className="text-sm font-medium text-foreground">Quality / Compression</span>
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
            <p className="text-xs text-muted-foreground">
              Pages are re-rendered as JPEG images. Text-based PDFs may appear slightly softer at lower quality settings.
            </p>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleCompress} size="lg">Compress PDF</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message={progressMsg} />}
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
