import { sniffPicture } from "@/tools/shared/pictureSniff";
import { useState, useCallback, useRef } from "react";
import { Move, Download, Lock, Unlock, RotateCw } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToolRun } from "@/hooks/useToolRun";
import { useHeavyTaskWorker } from "@/hooks/useHeavyTaskWorker";
import { toast } from "sonner";

interface Preset {
  label: string;
  platform: string;
  width: number;
  height: number;
}

const presets: Preset[] = [
  { label: "Post", platform: "Instagram", width: 1080, height: 1080 },
  { label: "Story", platform: "Instagram", width: 1080, height: 1920 },
  { label: "Landscape", platform: "Instagram", width: 1080, height: 566 },
  { label: "Thumbnail", platform: "YouTube", width: 1280, height: 720 },
  { label: "Banner", platform: "YouTube", width: 2560, height: 1440 },
  { label: "Post", platform: "Twitter", width: 1200, height: 675 },
  { label: "Header", platform: "Twitter", width: 1500, height: 500 },
  { label: "Banner", platform: "LinkedIn", width: 1584, height: 396 },
  { label: "Post", platform: "LinkedIn", width: 1200, height: 627 },
  { label: "Cover", platform: "Facebook", width: 820, height: 312 },
  { label: "Post", platform: "Facebook", width: 1200, height: 630 },
  { label: "Pin", platform: "Pinterest", width: 1000, height: 1500 },
];

const ImageResizer = () => {
  const { run } = useToolRun("image-resizer");
  const { run: runWorker } = useHeavyTaskWorker();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [origWidth, setOrigWidth] = useState(0);
  const [origHeight, setOrigHeight] = useState(0);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [lockAspect, setLockAspect] = useState(true);
  const [processing, setProcessing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const aspectRatio = origWidth / origHeight;

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = new window.Image();
    img.onload = () => {
      setOrigWidth(img.width);
      setOrigHeight(img.height);
      setWidth(img.width);
      setHeight(img.height);
      setFile(f);
      setPreviewUrl(url);
    };
    img.src = url;
  }, []);

  const updateWidth = (w: number) => {
    setWidth(w);
    if (lockAspect) setHeight(Math.round(w / aspectRatio));
  };

  const updateHeight = (h: number) => {
    setHeight(h);
    if (lockAspect) setWidth(Math.round(h * aspectRatio));
  };

  const applyPreset = (p: Preset) => {
    setWidth(p.width);
    setHeight(p.height);
    setLockAspect(false);
  };

  const handleResize = async () => {
    if (!file) return;
    setProcessing(true);
    await run(async () => {
      const buf = await file.arrayBuffer();
      // Browsers write JPG, PNG and WebP; every other type (GIF, BMP, SVG...) is saved as PNG and named so.
      // The type is read from the file's content, not its name, so a PNG named .jpg keeps its see-through areas.
      const real = sniffPicture(new Uint8Array(buf.slice(0, 64))).type;
      const mime = real === "jpeg" ? "image/jpeg" : real === "webp" ? "image/webp" : "image/png";
      const blob = await runWorker<Blob>({
        op: "imageResize",
        payload: buf,
        options: { width, height, mime, quality: mime === "image/png" ? undefined : 0.92 },
      });
      const ext = mime === "image/jpeg" ? "jpg" : mime === "image/webp" ? "webp" : "png";
      saveAs(blob, file.name.replace(/\.[^.]+$/, `-${width}x${height}.${ext}`));
      toast.success(`Resized to ${width}×${height}`);
    }, { bytesIn: file.size, errorToast: "Could not resize image" });
    setProcessing(false);
  };

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
  };

  return (
    <ToolPageShell
      title="Image Resizer"
      description="Resize images for social media platforms with one click. Instagram, YouTube, Twitter, LinkedIn & more."
      icon={Move}
      colorClass="bg-role-image"
    >
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone
            accept="image/*"
            onFilesSelected={handleFile}
            label="Drop your image here"
            sublabel="Supports JPG, PNG, WEBP, GIF"
          />
        ) : (
          <div className="space-y-6">
            {/* Preview */}
            <Card className="border-border/50 bg-card/50 backdrop-blur overflow-hidden">
              <CardContent className="p-4 flex justify-center">
                <img
                  src={previewUrl!}
                  alt="Preview"
                  className="max-h-64 rounded-lg object-contain"
                />
              </CardContent>
            </Card>

            {/* Original info */}
            <div className="flex items-center gap-2 text-sm text-muted-foreground justify-center">
              <span>Original: {origWidth} × {origHeight}px</span>
              <Badge variant="secondary">→</Badge>
              <span className="font-medium text-foreground">{width} × {height}px</span>
            </div>

            {/* Social Media Presets */}
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 space-y-4">
                <h3 className="font-display font-semibold text-foreground">Social Media Presets</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {presets.map((p) => (
                    <Button
                      key={`${p.platform}-${p.label}`}
                      variant={width === p.width && height === p.height ? "default" : "outline"}
                      size="sm"
                      className="text-xs justify-start"
                      onClick={() => applyPreset(p)}
                    >
                      <span className="truncate">{p.platform} {p.label}</span>
                      <Badge variant="secondary" className="ml-auto text-[10px]">{p.width}×{p.height}</Badge>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Custom size */}
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">W:</span>
                    <Input
                      type="number"
                      value={width}
                      onChange={(e) => updateWidth(Number(e.target.value))}
                      className="w-24"
                    />
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setLockAspect(!lockAspect)}
                    title={lockAspect ? "Unlock aspect ratio" : "Lock aspect ratio"}
                  >
                    {lockAspect ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                  </Button>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">H:</span>
                    <Input
                      type="number"
                      value={height}
                      onChange={(e) => updateHeight(Number(e.target.value))}
                      className="w-24"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={reset}>Choose Another</Button>
              <Button onClick={handleResize} disabled={processing}>
                {processing ? <><RotateCw className="mr-2 h-4 w-4 animate-spin" /> Resizing...</> : <><Download className="mr-2 h-4 w-4" /> Resize & Download</>}
              </Button>
            </div>
          </div>
        )}
      </div>
    </ToolPageShell>
  );
};

export default ImageResizer;
