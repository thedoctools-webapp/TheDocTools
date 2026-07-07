import { useState } from "react";
import { Minimize2 } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useToolRun } from "@/hooks/useToolRun";

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

type Stage = "upload" | "options" | "processing" | "done";
type Preset = "web" | "balanced" | "print";

const presets: Record<Preset, { label: string; desc: string; quality: number; scale: number }> = {
  web: { label: "Web", desc: "Smallest file, lower quality", quality: 0.35, scale: 0.8 },
  balanced: { label: "Balanced", desc: "Good quality, smaller size", quality: 0.55, scale: 1.0 },
  print: { label: "Print", desc: "High quality, moderate reduction", quality: 0.85, scale: 1.4 },
};

const CompressPdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [preset, setPreset] = useState<Preset>("balanced");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [originalSize, setOriginalSize] = useState(0);
  const [progressMsg, setProgressMsg] = useState("Compressing...");
  const { run } = useToolRun("Compress PDF");

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f); setOriginalSize(f.size); setStage("options");
  };

  const handleCompress = async () => {
    if (!file) return;
    setStage("processing"); setProgress(5);
    const { quality, scale } = presets[preset];
    const output = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setProgressMsg("Loading PDF...");
      const pdfJs = await pdfjsLib.getDocument({ data: bytes }).promise;
      const totalPages = pdfJs.numPages;
      setProgress(10);
      const newDoc = await PDFDocument.create();
      for (let i = 1; i <= totalPages; i++) {
        setProgressMsg(`Compressing page ${i} of ${totalPages}...`);
        const page = await pdfJs.getPage(i);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;
        const blob: Blob = await new Promise(resolve => canvas.toBlob(b => resolve(b!), "image/jpeg", quality));
        const imgBytes = new Uint8Array(await blob.arrayBuffer());
        const jpgImage = await newDoc.embedJpg(imgBytes);
        const newPage = newDoc.addPage([viewport.width, viewport.height]);
        newPage.drawImage(jpgImage, { x: 0, y: 0, width: viewport.width, height: viewport.height });
        setProgress(10 + Math.round((i / totalPages) * 85));
      }
      setProgressMsg("Saving PDF...");
      const pdfBytes = await newDoc.save({ useObjectStreams: true });
      setProgress(100);
      return pdfBytes;
    }, { bytesIn: file.size, errorToast: "Failed to compress this PDF." });
    if (output) { setResult(output); setStage("done"); }
    else { setStage("options"); }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); setOriginalSize(0); setProgress(0); };

  const savings = result ? Math.max(0, ((1 - result.length / originalSize) * 100)) : 0;

  return (
    <ToolPageLayout title="Compress PDF" description="Reduce file size by re-rendering pages at lower quality" icon={Minimize2} colorClass="bg-tool-compress">
      {stage === "upload" && (
        <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="Pages are re-rendered as compressed JPEGs" />
      )}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-6">
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">{file?.name}</strong> | {(originalSize / 1024).toFixed(0)} KB
            </p>
            <div className="space-y-3">
              <span className="text-sm font-medium text-foreground">Compression preset</span>
              <div className="grid grid-cols-3 gap-3">
                {(Object.entries(presets) as [Preset, typeof presets.web][]).map(([key, p]) => (
                  <button key={key} onClick={() => setPreset(key)}
                    className={cn(
                      "rounded-xl border-2 p-4 text-left transition-all",
                      preset === key ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground/30"
                    )}>
                    <div className="text-sm font-semibold text-foreground">{p.label}</div>
                    <div className="text-xs text-muted-foreground mt-1">{p.desc}</div>
                  </button>
                ))}
              </div>
            </div>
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
              <p className="font-display text-lg font-semibold text-green-600 dark:text-green-400">{savings.toFixed(0)}%</p>
            </div>
          </div>
          {/* Visual savings bar */}
          <div className="max-w-md mx-auto">
            <div className="h-3 rounded-full bg-muted overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-primary to-green-500 transition-all duration-1000" style={{ width: `${Math.min(savings, 100)}%` }} />
            </div>
          </div>
          <DownloadResult fileData={result} fileName={`compressed_${file?.name || "output.pdf"}`} onReset={handleReset} />
        </div>
      )}
    </ToolPageLayout>
  );
};

export default CompressPdf;
