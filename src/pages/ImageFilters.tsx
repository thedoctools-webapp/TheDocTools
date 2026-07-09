import { Sparkles, Download, Archive } from "lucide-react";
import { useState, useCallback, useRef, useEffect } from "react";
import { saveAs } from "file-saver";
import JSZip from "jszip";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToolRun } from "@/hooks/useToolRun";
import { runBatch } from "@/lib/batchProcess";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import DuplicateFilesBanner from "@/components/DuplicateFilesBanner";
import { toast } from "sonner";

type FilterName = "none" | "grayscale" | "sepia" | "vintage" | "bw";

const filters: { name: FilterName; label: string; css: string }[] = [
  { name: "none", label: "Original", css: "none" },
  { name: "grayscale", label: "Grayscale", css: "grayscale(100%)" },
  { name: "sepia", label: "Sepia", css: "sepia(100%)" },
  { name: "vintage", label: "Vintage", css: "sepia(50%) contrast(90%) brightness(90%) saturate(80%)" },
  { name: "bw", label: "Black & White", css: "grayscale(100%) contrast(120%)" },
];

interface OutItem { name: string; data: Uint8Array }

const filterOne = (file: File, css: string, filterName: string): Promise<OutItem> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width; canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.filter = css || "none";
      ctx.drawImage(img, 0, 0);
      ctx.filter = "none";
      canvas.toBlob(async (b) => {
        URL.revokeObjectURL(url);
        if (!b) return reject(new Error("Export failed"));
        const buf = new Uint8Array(await b.arrayBuffer());
        resolve({ name: file.name.replace(/\.[^.]+$/, `-${filterName}.png`), data: buf });
      }, "image/png");
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Load failed")); };
    img.src = url;
  });

const ImageFilters = () => {
  const { run } = useToolRun("image-filters");
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewImg, setPreviewImg] = useState<HTMLImageElement | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterName>("none");
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outputs, setOutputs] = useState<OutItem[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const { duplicates, check } = useDuplicateDetector();

  const handleFiles = useCallback((fs: File[]) => {
    if (!fs.length) return;
    setFiles(fs); check(fs); setOutputs([]); setActiveFilter("none");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(fs[0]);
    setPreviewUrl(url);
    const img = new window.Image();
    img.onload = () => setPreviewImg(img);
    img.src = url;
  }, [previewUrl, check]);

  useEffect(() => {
    if (!previewImg || !canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.width = previewImg.width; canvas.height = previewImg.height;
    const ctx = canvas.getContext("2d")!;
    const filter = filters.find((f) => f.name === activeFilter);
    ctx.filter = filter?.css || "none";
    ctx.drawImage(previewImg, 0, 0);
    ctx.filter = "none";
  }, [previewImg, activeFilter]);

  const handleProcess = async () => {
    if (!files.length) return;
    const filter = filters.find((f) => f.name === activeFilter);
    if (!filter) return;
    setProcessing(true); setProgress(0); setOutputs([]);
    const bytesIn = files.reduce((s, f) => s + f.size, 0);
    await run(async () => {
      const res = await runBatch({
        files,
        process: (f) => filterOne(f, filter.css, activeFilter),
        onProgress: (p) => setProgress(p),
      });
      setOutputs(res.outputs);
      if (res.errors.length) toast.warning(`${res.errors.length} of ${files.length} failed`);
      if (res.outputs.length) toast.success(`Applied filter to ${res.outputs.length} image${res.outputs.length > 1 ? "s" : ""}`);
      if (!res.outputs.length) throw new Error("All files failed");
    }, { bytesIn, errorToast: "Could not apply filter" });
    setProcessing(false);
  };

  const downloadAll = async () => {
    if (outputs.length === 1) return saveAs(new Blob([outputs[0].data as BlobPart], { type: "image/png" }), outputs[0].name);
    const zip = new JSZip();
    outputs.forEach((o) => zip.file(o.name, o.data));
    saveAs(await zip.generateAsync({ type: "blob" }), "filtered-images.zip");
  };

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFiles([]); setPreviewUrl(null); setPreviewImg(null); setOutputs([]); setProgress(0); setActiveFilter("none");
  };

  return (
    <ToolPageLayout title="Image Filters" description="Apply beautiful filters to one or many images." icon={Sparkles} colorClass="bg-role-image">
      <div className="mx-auto max-w-4xl space-y-8">
        {!files.length ? (
          <FileUploadZone accept="image/*" multiple maxFiles={20} maxSizeMB={25} onFilesSelected={handleFiles} label="Drop your images here" sublabel="Up to 20 files" />
        ) : (
          <div className="space-y-6">
            <DuplicateFilesBanner duplicates={duplicates} />
            <Card className="border-border/50 bg-card/50 overflow-hidden">
              <CardContent className="p-4 flex flex-col items-center gap-2">
                <canvas ref={canvasRef} className="max-h-[360px] max-w-full rounded-lg" />
                {files.length > 1 && <p className="text-xs text-muted-foreground">Preview shows first of {files.length} files. Same filter applies to all.</p>}
              </CardContent>
            </Card>
            <div className="flex gap-3 justify-center flex-wrap">
              {filters.map((f) => (
                <button key={f.name} onClick={() => setActiveFilter(f.name)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl p-2 transition-all ${activeFilter === f.name ? "ring-2 ring-primary bg-primary/10" : "hover:bg-muted"}`}>
                  <div className="h-16 w-16 rounded-lg overflow-hidden bg-muted">
                    <img src={previewUrl!} alt={f.label} className="h-full w-full object-cover" style={{ filter: f.css }} />
                  </div>
                  <span className="text-xs font-medium">{f.label}</span>
                </button>
              ))}
            </div>
            {processing && (
              <div className="space-y-2 max-w-md mx-auto">
                <Progress value={progress} className="h-2" />
                <p className="text-center text-xs text-muted-foreground">Applying filter... {Math.round(progress)}%</p>
              </div>
            )}
            {outputs.length > 0 && !processing && (
              <div className="rounded-xl border border-border bg-muted/40 p-4 flex items-center justify-center gap-3">
                <span className="text-sm">{outputs.length} file{outputs.length > 1 ? "s" : ""} ready</span>
                <Button variant="secondary" onClick={downloadAll}><Archive className="mr-2 h-4 w-4" />Download {outputs.length > 1 ? "All (ZIP)" : ""}</Button>
              </div>
            )}
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={reset}>Choose Others</Button>
              <Button onClick={handleProcess} disabled={processing || activeFilter === "none"}>
                {processing ? "Processing..." : <><Download className="mr-2 h-4 w-4" />Apply to {files.length > 1 ? `${files.length} Images` : "Image"}</>}
              </Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload one or many images", "Select a filter preset", "Download filtered images (ZIP for batches)"]} />
        <FAQSection toolName="Image Filters" />
        <RelatedToolsGrid currentToolHref="/image-filters" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageFilters;
