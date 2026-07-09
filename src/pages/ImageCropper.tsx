import { Crop } from "lucide-react";
import { useState, useCallback, useRef } from "react";
import { Download, RotateCw, Grid3X3 } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useToolRun } from "@/hooks/useToolRun";
import { toast } from "sonner";

const ASPECT_RATIOS = [
  { label: "Free", value: null },
  { label: "1:1", value: 1 },
  { label: "16:9", value: 16 / 9 },
  { label: "4:3", value: 4 / 3 },
  { label: "3:2", value: 3 / 2 },
  { label: "9:16", value: 9 / 16 },
  { label: "2:3", value: 2 / 3 },
];

const ImageCropper = () => {
  const { run } = useToolRun("image-cropper");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [cropW, setCropW] = useState(0);
  const [cropH, setCropH] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [aspectRatio, setAspectRatio] = useState<number | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const imgDisplayRef = useRef<HTMLImageElement>(null);
  const [processing, setProcessing] = useState(false);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    setFile(f);
    setPreviewUrl(url);
    const img = new window.Image();
    img.onload = () => { setImgEl(img); setCropX(0); setCropY(0); setCropW(img.width); setCropH(img.height); };
    img.src = url;
  }, []);

  const getScale = () => {
    if (!imgDisplayRef.current || !imgEl) return 1;
    return imgDisplayRef.current.clientWidth / imgEl.width;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    const rect = imgDisplayRef.current?.getBoundingClientRect();
    if (!rect) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const scale = getScale();
    setIsDragging(true);
    const x = (e.clientX - rect.left) / scale;
    const y = (e.clientY - rect.top) / scale;
    setDragStart({ x, y });
    setCropX(Math.round(x)); setCropY(Math.round(y));
    setCropW(0); setCropH(0);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !imgDisplayRef.current || !imgEl) return;
    const rect = imgDisplayRef.current.getBoundingClientRect();
    const scale = getScale();
    const x = Math.max(0, Math.min(imgEl.width, (e.clientX - rect.left) / scale));
    const y = Math.max(0, Math.min(imgEl.height, (e.clientY - rect.top) / scale));
    const w = Math.abs(x - dragStart.x);
    let h = Math.abs(y - dragStart.y);
    if (aspectRatio) {
      h = w / aspectRatio;
    }
    setCropW(Math.round(w));
    setCropH(Math.round(h));
    setCropX(Math.round(Math.min(x, dragStart.x)));
    setCropY(Math.round(Math.min(y, dragStart.y)));
  };

  const handlePointerUp = () => setIsDragging(false);

  const handleDownload = async () => {
    if (!imgEl || !file) return;
    setProcessing(true);
    await run(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = cropW || imgEl.width;
      canvas.height = cropH || imgEl.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(imgEl, cropX, cropY, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
      const blob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Export failed")), "image/png")
      );
      saveAs(blob, file.name.replace(/\.[^.]+$/, "-cropped.png"));
      toast.success("Image cropped");
    }, { bytesIn: file.size, errorToast: "Could not crop image" });
    setProcessing(false);
  };

  const reset = () => { if (previewUrl) URL.revokeObjectURL(previewUrl); setFile(null); setPreviewUrl(null); setImgEl(null); };
  const scale = getScale();

  return (
    <ToolPageLayout title="Image Cropper" description="Crop images with aspect ratio presets, rule-of-thirds grid, and touch support" icon={Crop} colorClass="bg-role-image">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" />
        ) : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50 overflow-hidden">
              <CardContent className="p-4">
                <div
                  className="relative inline-block cursor-crosshair select-none"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  style={{ touchAction: "none" }}
                >
                  <img ref={imgDisplayRef} src={previewUrl!} alt="Preview" className="max-h-[400px] max-w-full rounded-lg" draggable={false} />
                  {/* Dark overlay outside crop */}
                  {cropW > 0 && cropH > 0 && (
                    <>
                      {/* design-token-exception: canvas overlay | scrim */}
                      <div className="absolute inset-0 bg-black/40 pointer-events-none rounded-lg" />
                      <div
                        className="absolute border-2 border-primary pointer-events-none"
                        style={{ left: cropX * scale, top: cropY * scale, width: cropW * scale, height: cropH * scale, boxShadow: "0 0 0 9999px transparent" }}
                      >
                        {/* design-token-exception: canvas overlay | mix-blend cutout */}
                        <div className="absolute inset-0 bg-white mix-blend-destination-out" />
                      </div>
                      {/* Clear crop area overlay */}
                      <div
                        className="absolute pointer-events-none overflow-hidden rounded-lg"
                        style={{ left: cropX * scale, top: cropY * scale, width: cropW * scale, height: cropH * scale }}
                      >
                        <img
                          src={previewUrl!}
                          alt=""
                          className="max-h-[400px] max-w-full"
                          style={{ marginLeft: -(cropX * scale), marginTop: -(cropY * scale) }}
                          draggable={false}
                        />
                      </div>
                      {/* Rule of thirds grid | design-token-exception: canvas overlay guides */}
                      {showGrid && (
                        <div className="absolute pointer-events-none" style={{ left: cropX * scale, top: cropY * scale, width: cropW * scale, height: cropH * scale }}>
                          <div className="absolute top-1/3 left-0 right-0 h-px bg-white/40" />
                          <div className="absolute top-2/3 left-0 right-0 h-px bg-white/40" />
                          <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/40" />
                          <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/40" />
                        </div>
                      )}
                      {/* Size indicator | design-token-exception: canvas overlay badge */}
                      <div className="absolute pointer-events-none text-[10px] font-mono text-white bg-black/60 px-1.5 py-0.5 rounded" style={{ left: cropX * scale + 4, top: cropY * scale + 4 }}>
                        {cropW} x {cropH}
                      </div>
                    </>

                  )}
                </div>
              </CardContent>
            </Card>

            {/* Aspect ratio presets */}
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-sm font-medium text-muted-foreground">Ratio:</span>
              {ASPECT_RATIOS.map((ar) => (
                <Button
                  key={ar.label}
                  variant="outline"
                  size="sm"
                  className={cn("h-8 text-xs", aspectRatio === ar.value && "border-primary bg-primary/10 text-primary")}
                  onClick={() => setAspectRatio(ar.value)}
                >
                  {ar.label}
                </Button>
              ))}
              <Button variant="ghost" size="sm" className="h-8 text-xs ml-2" onClick={() => setShowGrid(!showGrid)}>
                <Grid3X3 className="h-3 w-3 mr-1" />
                {showGrid ? "Hide Grid" : "Show Grid"}
              </Button>
            </div>

            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-4 flex flex-wrap gap-4 items-center">
                <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">X:</span><Input type="number" value={cropX} onChange={(e) => setCropX(Number(e.target.value))} className="w-20" /></div>
                <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">Y:</span><Input type="number" value={cropY} onChange={(e) => setCropY(Number(e.target.value))} className="w-20" /></div>
                <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">W:</span><Input type="number" value={cropW} onChange={(e) => setCropW(Number(e.target.value))} className="w-20" /></div>
                <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">H:</span><Input type="number" value={cropH} onChange={(e) => setCropH(Number(e.target.value))} className="w-20" /></div>
              </CardContent>
            </Card>

            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={reset}>Choose Another</Button>
              <Button onClick={handleDownload} disabled={processing}>
                {processing ? <><RotateCw className="mr-2 h-4 w-4 animate-spin" />Processing...</> : <><Download className="mr-2 h-4 w-4" />Download Cropped</>}
              </Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your image", "Select aspect ratio preset or drag freely", "Toggle rule-of-thirds grid for composition", "Enter precise dimensions or drag to select", "Download the cropped image"]} />
        <FAQSection toolName="Image Cropper" />
        <RelatedToolsGrid currentToolHref="/image-cropper" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageCropper;
