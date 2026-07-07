import { Sparkles } from "lucide-react";
import { useState, useCallback, useRef, useEffect } from "react";
import { Download, RotateCw } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToolRun } from "@/hooks/useToolRun";
import { toast } from "sonner";

type FilterName = "none" | "grayscale" | "sepia" | "vintage" | "bw";

const filters: { name: FilterName; label: string; css: string }[] = [
  { name: "none", label: "Original", css: "none" },
  { name: "grayscale", label: "Grayscale", css: "grayscale(100%)" },
  { name: "sepia", label: "Sepia", css: "sepia(100%)" },
  { name: "vintage", label: "Vintage", css: "sepia(50%) contrast(90%) brightness(90%) saturate(80%)" },
  { name: "bw", label: "Black & White", css: "grayscale(100%) contrast(120%)" },
];

const ImageFilters = () => {
  const { run } = useToolRun("image-filters");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterName>("none");
  const [processing, setProcessing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0]; if (!f) return;
    const url = URL.createObjectURL(f);
    setFile(f); setPreviewUrl(url); setActiveFilter("none");
    const img = new window.Image(); img.onload = () => setImgEl(img); img.src = url;
  }, []);

  useEffect(() => {
    if (!imgEl || !canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.width = imgEl.width; canvas.height = imgEl.height;
    const ctx = canvas.getContext("2d")!;
    const filter = filters.find((f) => f.name === activeFilter);
    ctx.filter = filter?.css || "none";
    ctx.drawImage(imgEl, 0, 0);
    ctx.filter = "none";
  }, [imgEl, activeFilter]);

  const handleDownload = async () => {
    if (!canvasRef.current || !file) return;
    setProcessing(true);
    await run(async () => {
      const blob: Blob = await new Promise((resolve, reject) =>
        canvasRef.current!.toBlob((b) => b ? resolve(b) : reject(new Error("Export failed")), "image/png")
      );
      saveAs(blob, file.name.replace(/\.[^.]+$/, `-${activeFilter}.png`));
      toast.success("Filter applied");
    }, { bytesIn: file.size, errorToast: "Could not apply filter" });
    setProcessing(false);
  };

  const reset = () => { if (previewUrl) URL.revokeObjectURL(previewUrl); setFile(null); setPreviewUrl(null); setImgEl(null); };

  return (
    <ToolPageLayout title="Image Filters" description="Apply beautiful filters like grayscale, sepia, vintage, and black & white to your photos." icon={Sparkles} colorClass="bg-tool-image-filters">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" /> : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50 overflow-hidden">
              <CardContent className="p-4 flex justify-center">
                <canvas ref={canvasRef} className="max-h-[400px] max-w-full rounded-lg" />
              </CardContent>
            </Card>
            {/* Filter thumbnails */}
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
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={reset}>Choose Another</Button>
              <Button onClick={handleDownload} disabled={processing}>{processing ? "Processing..." : <><Download className="mr-2 h-4 w-4" />Download</>}</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your image", "Select a filter preset", "Preview and download the result"]} />
        <FAQSection toolName="Image Filters" />
        <RelatedToolsGrid currentToolHref="/image-filters" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageFilters;
