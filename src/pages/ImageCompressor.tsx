import { useState, useCallback, useRef } from "react";
import { Download, RotateCw, Minimize2 } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ImageCompare from "@/components/ImageCompare";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { BatchRunner } from "@/components/tool/BatchRunner";
import { useToolRun } from "@/hooks/useToolRun";
import { useHeavyTaskWorker } from "@/hooks/useHeavyTaskWorker";
import { toast } from "sonner";

const formatBytes = (bytes: number) => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
};

const PRESETS = [
  { label: "Web", quality: 60, desc: "Small file, good for web" },
  { label: "Balanced", quality: 75, desc: "Good balance of size and quality" },
  { label: "High", quality: 90, desc: "High quality, larger file" },
];

const ImageCompressor = () => {
  const { run } = useToolRun("image-compressor");
  const { run: runWorker } = useHeavyTaskWorker();
  const [file, setFile] = useState<File | null>(null);
  const [quality, setQuality] = useState(75);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [outputFormat, setOutputFormat] = useState<"jpeg" | "webp" | "png">("jpeg");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<"single" | "batch">("single");

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setResultBlob(null);
    setResultUrl(null);
  }, []);

  const compress = useCallback(async () => {
    if (!file) return;
    setProcessing(true);
    await run(async () => {
      const buf = await file.arrayBuffer();
      const mime = `image/${outputFormat}`;
      const q = outputFormat === "png" ? undefined : quality / 100;
      const blob = await runWorker<Blob>({
        op: "imageCompress",
        payload: buf,
        options: { mime, quality: q, flatten: outputFormat !== "png" },
      });
      setResultBlob(blob);
      setResultUrl(URL.createObjectURL(blob));
      const pct = Math.round((1 - blob.size / file.size) * 100);
      toast.success(pct > 0 ? `Reduced by ${pct}%` : "Compressed");
    }, { bytesIn: file.size, errorToast: "Could not compress image" });
    setProcessing(false);
  }, [file, quality, outputFormat, run, runWorker]);

  const download = () => {
    if (resultBlob && file) {
      const ext = outputFormat === "jpeg" ? "jpg" : outputFormat;
      saveAs(resultBlob, file.name.replace(/\.[^.]+$/, `-compressed.${ext}`));
    }
  };

  const savings = resultBlob && file ? Math.round((1 - resultBlob.size / file.size) * 100) : 0;

  return (
    <ToolPageShell title="Image Compressor" description="Compress images with quality presets, format selection, and before/after comparison" icon={Minimize2} colorClass="bg-role-image">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="flex gap-2" role="tablist" aria-label="Compression mode">
          {(["single", "batch"] as const).map((m) => (
            <Button
              key={m}
              role="tab"
              aria-selected={mode === m}
              variant={mode === m ? "default" : "outline"}
              size="sm"
              className="min-h-11 sm:min-h-9"
              onClick={() => setMode(m)}
            >
              {m === "single" ? "One image" : "Batch (many images)"}
            </Button>
          ))}
        </div>

        {mode === "batch" ? (
          <BatchRunner
            accept="image/*"
            zipName="compressed-images"
            itemLabel="images"
            label="Drop your images here"
            sublabel="Up to 50 images | compressed in your browser"
            process={async (f) => {
              const buf = await f.arrayBuffer();
              const mime = `image/${outputFormat}`;
              const q = outputFormat === "png" ? undefined : quality / 100;
              const blob = await runWorker<Blob>({
                op: "imageCompress",
                payload: buf,
                options: { mime, quality: q, flatten: outputFormat !== "png" },
              });
              const ext = outputFormat === "jpeg" ? "jpg" : outputFormat;
              return {
                name: f.name.replace(/\.[^.]+$/, `-compressed.${ext}`),
                data: new Uint8Array(await blob.arrayBuffer()),
              };
            }}
          />
        ) : !file ? (
          <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" sublabel="Supports JPG, PNG, WebP and more" />
        ) : (
          <div className="space-y-6">
            {/* Before/After comparison */}
            {previewUrl && resultUrl ? (
              <ImageCompare originalSrc={previewUrl} processedSrc={resultUrl} className="max-h-[400px]" />
            ) : (
              <Card className="border-border/50 bg-card/50">
                <CardContent className="p-4 flex justify-center">
                  {previewUrl && <img src={previewUrl} alt="Image compression preview" className="max-h-[300px] rounded-lg object-contain" />}
                </CardContent>
              </Card>
            )}

            <canvas ref={canvasRef} className="hidden" />

            {/* Presets */}
            <div className="flex gap-2 flex-wrap">
              {PRESETS.map((p) => (
                <Button
                  key={p.label}
                  variant="outline"
                  size="sm"
                  className={cn("text-xs", quality === p.quality && "border-primary bg-primary/10 text-primary")}
                  onClick={() => setQuality(p.quality)}
                >
                  {p.label} ({p.quality}%)
                </Button>
              ))}
            </div>

            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-foreground">Quality</label>
                  <span className="text-sm font-mono text-muted-foreground">{quality}%</span>
                </div>
                <Slider value={[quality]} onValueChange={([v]) => setQuality(v)} min={10} max={100} step={1} />

                <div className="flex items-center gap-3">
                  <label className="text-sm font-medium text-foreground">Format:</label>
                  <div className="flex gap-1 rounded-lg border border-border overflow-hidden">
                    {(["jpeg", "webp", "png"] as const).map((fmt) => (
                      <button
                        key={fmt}
                        onClick={() => setOutputFormat(fmt)}
                        className={cn("px-3 py-1.5 text-xs font-medium transition-colors", outputFormat === fmt ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted")}
                      >
                        {fmt.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {/* File size info */}
                <div className="flex items-center gap-4 text-xs font-mono">
                  <span className="text-muted-foreground">Original: {formatBytes(file.size)}</span>
                  {resultBlob && (
                    <>
                      <span className="text-foreground">Compressed: {formatBytes(resultBlob.size)}</span>
                      <span className={cn("font-bold", savings > 0 ? "text-accent" : "text-destructive")}>
                        {savings > 0 ? `-${savings}%` : `+${Math.abs(savings)}%`}
                      </span>
                    </>
                  )}
                </div>

                {/* Visual savings bar */}
                {resultBlob && (
                  <div className="space-y-1">
                    <div className="flex gap-1 h-3 rounded-full overflow-hidden bg-muted">
                      <div className="bg-primary rounded-full transition-all" style={{ width: `${Math.max(5, 100 - savings)}%` }} />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={() => { setFile(null); setPreviewUrl(null); setResultBlob(null); setResultUrl(null); }}>Choose Another</Button>
              <Button onClick={compress} disabled={processing}>{processing ? <><RotateCw className="mr-2 h-4 w-4 animate-spin" />Compressing...</> : "Compress"}</Button>
              {resultBlob && <Button onClick={download}><Download className="mr-2 h-4 w-4" />Download</Button>}
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your image", "Select a quality preset or adjust the slider", "Choose output format (JPEG, WebP, PNG)", "Click Compress and compare before/after", "Download the compressed file"]} />
        <FAQSection toolName="Image Compressor" />
        <RelatedToolsGrid currentToolHref="/image-compressor" />
      </div>
    </ToolPageShell>
  );
};

export default ImageCompressor;
