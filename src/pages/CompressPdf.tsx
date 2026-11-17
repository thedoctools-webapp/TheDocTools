import { useState } from "react";
import { Minimize2 } from "lucide-react";
import { loadPdfJs } from "@/tools/shared/pdfText";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import DownloadZipResult from "@/components/DownloadZipResult";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useToolRun } from "@/hooks/useToolRun";
import { useHeavyTaskWorker } from "@/hooks/useHeavyTaskWorker";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import DuplicateFilesBanner from "@/components/DuplicateFilesBanner";
import { runBatch } from "@/lib/batchProcess";
import { toast } from "sonner";
import type { ImagePage } from "@/workers/heavyTask.worker";

type Stage = "upload" | "options" | "processing" | "done";
type Preset = "web" | "balanced" | "print";

const presets: Record<Preset, { label: string; desc: string; quality: number; scale: number }> = {
  web:      { label: "Web",      desc: "Smallest file, lower quality",  quality: 0.35, scale: 0.8 },
  balanced: { label: "Balanced", desc: "Good quality, smaller size",    quality: 0.55, scale: 1.0 },
  print:    { label: "Print",    desc: "High quality, moderate reduce", quality: 0.85, scale: 1.4 },
};

const CompressPdf = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [stage, setStage] = useState<Stage>("upload");
  const [preset, setPreset] = useState<Preset>("balanced");
  const [progress, setProgress] = useState(0);
  const [progressMsg, setProgressMsg] = useState("Compressing...");
  const [outputs, setOutputs] = useState<{ name: string; data: Uint8Array }[]>([]);
  const [originalTotal, setOriginalTotal] = useState(0);
  const { run } = useToolRun("Compress PDF");
  const { run: runWorker } = useHeavyTaskWorker();

  const { duplicates, check } = useDuplicateDetector();

  const handleFilesSelected = (incoming: File[]) => {
    if (incoming.length === 0) return;
    setFiles(incoming);
    setOriginalTotal(incoming.reduce((s, f) => s + f.size, 0));
    setStage("options");
    check(incoming);
  };


  const handleCompress = async () => {
    if (files.length === 0) return;
    setStage("processing");
    setProgress(0);
    const { quality, scale } = presets[preset];

    const result = await run(async () => {
      return runBatch({
        files,
        onProgress: (pct, i, name) => {
          setProgress(pct);
          setProgressMsg(`Compressing ${i + 1} of ${files.length} · ${name}`);
        },
        process: async (f) => {
          const bytes = new Uint8Array(await f.arrayBuffer());
          const pdfjsLib = await loadPdfJs();
          const pdfJs = await pdfjsLib.getDocument({ data: bytes }).promise;
          const totalPages = pdfJs.numPages;
          const pages: ImagePage[] = [];
          for (let p = 1; p <= totalPages; p++) {
            const page = await pdfJs.getPage(p);
            const viewport = page.getViewport({ scale });
            const canvas = document.createElement("canvas");
            canvas.width = Math.round(viewport.width);
            canvas.height = Math.round(viewport.height);
            const ctx = canvas.getContext("2d")!;
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvasContext: ctx, viewport }).promise;
            const blob: Blob = await new Promise((resolve) =>
              canvas.toBlob((b) => resolve(b!), "image/jpeg", quality),
            );
            pages.push({
              jpegBytes: new Uint8Array(await blob.arrayBuffer()),
              width: viewport.width,
              height: viewport.height,
            });
          }
          const data = await runWorker<Uint8Array>({
            op: "pdfAssembleFromJpegs",
            payload: pages,
            options: { useObjectStreams: true },
          });
          // Text-only PDFs can get larger when re-rendered as images. Never hand
          // back a file bigger than the one the user gave us. (bytes is detached
          // by pdf.js, so re-read the original from the File.)
          if (data.length >= f.size) {
            return { name: `compressed_${f.name}`, data: new Uint8Array(await f.arrayBuffer()) };
          }
          return { name: `compressed_${f.name}`, data };
        },
      });
    }, { bytesIn: originalTotal, errorToast: "Failed to compress PDFs." });

    if (!result) { setStage("options"); return; }
    if (result.errors.length > 0) {
      toast.warning(`${result.errors.length} file${result.errors.length === 1 ? "" : "s"} failed`, {
        description: result.errors.map((e) => e.file.name).join(", "),
      });
    }
    if (result.outputs.length === 0) { setStage("options"); return; }
    setOutputs(result.outputs);
    setStage("done");
  };

  const handleReset = () => {
    setFiles([]); setOutputs([]); setStage("upload");
    setOriginalTotal(0); setProgress(0);
  };

  const compressedTotal = outputs.reduce((s, o) => s + o.data.length, 0);
  const savings = originalTotal ? Math.max(0, (1 - compressedTotal / originalTotal) * 100) : 0;

  return (
    <ToolPageShell
      title="Compress PDF"
      description="Reduce file size by re-rendering pages at lower quality"
      icon={Minimize2}
      colorClass="bg-role-document"
      specs={{ input: "PDF", output: "PDF", maxSize: "100 MB", batch: "20 files" }}
    >
      {stage === "upload" && (
        <FileUploadZone
          accept=".pdf"
          multiple
          maxFiles={20}
          onFilesSelected={handleFilesSelected}
          label="Drop your PDF files here"
          sublabel="Pages are re-rendered as compressed JPEGs"
        />
      )}
      {stage === "options" && (
        <div className="space-y-6">
          <DuplicateFilesBanner duplicates={duplicates} />
          <div className="rounded-xl border bg-card p-6 space-y-6">
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">
                {files.length === 1 ? files[0].name : `${files.length} files selected`}
              </strong>{" "}
              | {(originalTotal / 1024).toFixed(0)} KB total
            </p>
            <div className="space-y-3">
              <span className="text-sm font-medium text-foreground">Compression preset</span>
              <div className="grid grid-cols-3 gap-3">
                {(Object.entries(presets) as [Preset, typeof presets.web][]).map(([key, p]) => (
                  <button
                    key={key}
                    onClick={() => setPreset(key)}
                    className={cn(
                      "rounded-xl border-2 p-4 text-left transition-all",
                      preset === key ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground/30",
                    )}
                  >
                    <div className="text-sm font-semibold text-foreground">{p.label}</div>
                    <div className="text-xs text-muted-foreground mt-1">{p.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleCompress} size="lg">
              Compress {files.length > 1 ? `${files.length} PDFs` : "PDF"}
            </Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message={progressMsg} />}
      {stage === "done" && outputs.length > 0 && (
        <div className="space-y-4">
          <div className="flex justify-center gap-6 text-center">
            <div>
              <p className="text-xs text-muted-foreground">Original</p>
              <p className="font-display text-lg font-semibold text-foreground">{(originalTotal / 1024).toFixed(0)} KB</p>
            </div>
            <div className="text-2xl text-muted-foreground">→</div>
            <div>
              <p className="text-xs text-muted-foreground">Compressed</p>
              <p className="font-display text-lg font-semibold text-primary">{(compressedTotal / 1024).toFixed(0)} KB</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Saved</p>
              <p className="font-display text-lg font-semibold text-success">{savings.toFixed(0)}%</p>
            </div>
          </div>
          <div className="max-w-md mx-auto">
            <div className="h-3 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-success transition-all duration-1000"
                style={{ width: `${Math.min(savings, 100)}%` }}
              />
            </div>
          </div>
          {outputs.length === 1 ? (
            <DownloadResult fileData={outputs[0].data} fileName={outputs[0].name} onReset={handleReset} />
          ) : (
            <DownloadZipResult
              files={outputs}
              onReset={handleReset}
              toolName="Compress PDF"
              inputNames={files.map((f) => f.name)}
            />
          )}
        </div>
      )}
    </ToolPageShell>
  );
};

export default CompressPdf;
