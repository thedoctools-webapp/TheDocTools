import { useState, useCallback, useRef, useEffect } from "react";
import { Grid3X3, Download, RotateCw, Trash2 } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToolRun } from "@/hooks/useToolRun";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import DuplicateFilesBanner from "@/components/DuplicateFilesBanner";
import { toast } from "sonner";

interface Layout {
  label: string;
  cols: number;
  rows: number;
  minImages: number;
}

const layouts: Layout[] = [
  { label: "2 Side by Side", cols: 2, rows: 1, minImages: 2 },
  { label: "2 Stacked", cols: 1, rows: 2, minImages: 2 },
  { label: "2×2 Grid", cols: 2, rows: 2, minImages: 4 },
  { label: "3 Column", cols: 3, rows: 1, minImages: 3 },
  { label: "3×2 Grid", cols: 3, rows: 2, minImages: 6 },
  { label: "3×3 Grid", cols: 3, rows: 3, minImages: 9 },
];

const PhotoCollage = () => {
  const { run } = useToolRun("photo-collage");
  const { duplicates, check } = useDuplicateDetector();
  const [images, setImages] = useState<{ file: File; url: string }[]>([]);
  const [layout, setLayout] = useState<Layout>(layouts[2]);
  const [gap, setGap] = useState(8);
  const [bgColor, setBgColor] = useState("#ffffff");
  const [processing, setProcessing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFiles = useCallback((files: File[]) => {
    const newImages = files.map((f) => ({ file: f, url: URL.createObjectURL(f) }));
    setImages((prev) => {
      const next = [...prev, ...newImages].slice(0, 9);
      check(next.map((i) => i.file));
      return next;
    });
  }, [check]);

  const removeImage = (index: number) => {
    setImages((prev) => {
      URL.revokeObjectURL(prev[index].url);
      return prev.filter((_, i) => i !== index);
    });
  };

  const renderCollage = async () => {
    if (images.length < 2) return;
    setProcessing(true);
    const bytesIn = images.reduce((sum, i) => sum + i.file.size, 0);
    await run(async () => {
      const cellSize = 600;
      const totalWidth = layout.cols * cellSize + (layout.cols + 1) * gap;
      const totalHeight = layout.rows * cellSize + (layout.rows + 1) * gap;

      const canvas = document.createElement("canvas");
      canvas.width = totalWidth;
      canvas.height = totalHeight;
      const ctx = canvas.getContext("2d")!;

      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, totalWidth, totalHeight);

      const loadImg = (url: string): Promise<HTMLImageElement> =>
        new Promise((resolve) => {
          const img = new window.Image();
          img.onload = () => resolve(img);
          img.src = url;
        });

      const totalCells = layout.cols * layout.rows;
      const usedImages = images.slice(0, totalCells);

      for (let i = 0; i < usedImages.length; i++) {
        const img = await loadImg(usedImages[i].url);
        const col = i % layout.cols;
        const row = Math.floor(i / layout.cols);
        const x = gap + col * (cellSize + gap);
        const y = gap + row * (cellSize + gap);

        const scale = Math.max(cellSize / img.width, cellSize / img.height);
        const sw = cellSize / scale;
        const sh = cellSize / scale;
        const sx = (img.width - sw) / 2;
        const sy = (img.height - sh) / 2;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, cellSize, cellSize, 8);
        ctx.clip();
        ctx.drawImage(img, sx, sy, sw, sh, x, y, cellSize, cellSize);
        ctx.restore();
      }

      const blob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Export failed")), "image/png")
      );
      saveAs(blob, "collage.png");
      toast.success("Collage created");
    }, { bytesIn, errorToast: "Could not create collage" });
    setProcessing(false);
  };

  return (
    <ToolPageLayout
      title="Photo Collage Maker"
      description="Combine multiple photos into beautiful grid layouts. Upload 2-9 images and pick a layout."
      icon={Grid3X3}
      colorClass="bg-role-image"
    >
      <div className="mx-auto max-w-4xl space-y-8">
        {images.length === 0 ? (
          <FileUploadZone
            accept="image/*"
            multiple
            maxFiles={9}
            onFilesSelected={handleFiles}
            label="Drop your photos here"
            sublabel="Upload 2-9 images for your collage"
          />
        ) : (
          <div className="space-y-6">
            <DuplicateFilesBanner duplicates={duplicates} />
            {/* Thumbnails */}
            <div className="flex flex-wrap gap-3 justify-center">
              {images.map((img, i) => (
                <div key={i} className="relative group">
                  <img src={img.url} alt="" className="h-20 w-20 rounded-lg object-cover border border-border" />
                  {/* Always shown: a button that appears only on hover cannot be reached on a touch screen. */}
                  <button
                    type="button"
                    aria-label={`Remove picture ${i + 1}`}
                    onClick={() => removeImage(i)}
                    className="absolute -top-2 -right-2 grid h-7 w-7 place-items-center rounded-full bg-destructive text-destructive-foreground"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {images.length < 9 && (
                <label className="flex h-20 w-20 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-border text-muted-foreground hover:border-primary/50 transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => e.target.files && handleFiles(Array.from(e.target.files))}
                  />
                  <span className="text-2xl">+</span>
                </label>
              )}
            </div>

            {/* Layout presets */}
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 space-y-4">
                <h3 className="font-display font-semibold text-foreground">Layout</h3>
                <div className="flex flex-wrap gap-2">
                  {layouts.map((l) => (
                    <Button
                      key={l.label}
                      size="sm"
                      variant={layout.label === l.label ? "default" : "outline"}
                      onClick={() => setLayout(l)}
                      disabled={images.length < l.minImages}
                    >
                      {l.label}
                      {images.length < l.minImages && (
                        <Badge variant="secondary" className="ml-1 text-[10px]">Need {l.minImages}</Badge>
                      )}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Settings */}
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6">
                <div className="flex flex-wrap items-center gap-6">
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground">Gap:</span>
                    <Slider value={[gap]} onValueChange={([v]) => setGap(v)} min={0} max={40} className="w-32" />
                    <span className="text-sm text-muted-foreground">{gap}px</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground">Background:</span>
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="h-9 w-9 cursor-pointer rounded border-0 p-0"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={() => { images.forEach((i) => URL.revokeObjectURL(i.url)); setImages([]); }}>
                Start Over
              </Button>
              <Button onClick={renderCollage} disabled={processing || images.length < 2}>
                {processing ? <><RotateCw className="mr-2 h-4 w-4 animate-spin" /> Creating...</> : <><Download className="mr-2 h-4 w-4" /> Create & Download</>}
              </Button>
            </div>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
};

export default PhotoCollage;
