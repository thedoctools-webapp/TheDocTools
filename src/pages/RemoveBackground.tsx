import { useState, useCallback, useRef, useEffect } from "react";
import { Eraser, Download, RotateCw } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToolRun } from "@/hooks/useToolRun";
import { toast } from "sonner";

const RemoveBackground = () => {
  const { run } = useToolRun("remove-background");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [tolerance, setTolerance] = useState(30);
  const [processing, setProcessing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setResultUrl(null);
  }, []);

  const removeBackground = async () => {
    if (!file) return;
    setProcessing(true);
    await run(async () => {
      const img = new window.Image();
      img.src = URL.createObjectURL(file);
      await img.decode();

      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      const corners = [
        [0, 0],
        [canvas.width - 1, 0],
        [0, canvas.height - 1],
        [canvas.width - 1, canvas.height - 1],
      ];

      let totalR = 0, totalG = 0, totalB = 0;
      corners.forEach(([x, y]) => {
        const i = (y * canvas.width + x) * 4;
        totalR += data[i];
        totalG += data[i + 1];
        totalB += data[i + 2];
      });

      const bgR = totalR / 4;
      const bgG = totalG / 4;
      const bgB = totalB / 4;

      const tol = tolerance * 2.55;
      for (let i = 0; i < data.length; i += 4) {
        const dr = Math.abs(data[i] - bgR);
        const dg = Math.abs(data[i + 1] - bgG);
        const db = Math.abs(data[i + 2] - bgB);
        const distance = Math.sqrt(dr * dr + dg * dg + db * db);

        if (distance < tol) {
          data[i + 3] = 0;
        } else if (distance < tol * 1.5) {
          const alpha = Math.round(((distance - tol) / (tol * 0.5)) * 255);
          data[i + 3] = Math.min(data[i + 3], alpha);
        }
      }

      ctx.putImageData(imageData, 0, 0);

      const blob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Export failed")), "image/png")
      );
      if (resultUrl) URL.revokeObjectURL(resultUrl);
      setResultUrl(URL.createObjectURL(blob));
      toast.success("Background removed");
    }, { bytesIn: file.size, errorToast: "Could not remove background" });
    setProcessing(false);
  };

  const handleDownload = () => {
    if (!resultUrl || !file) return;
    fetch(resultUrl)
      .then((r) => r.blob())
      .then((blob) => saveAs(blob, file.name.replace(/\.[^.]+$/, "-no-bg.png")));
  };

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setFile(null);
    setPreviewUrl(null);
    setResultUrl(null);
  };

  return (
    <ToolPageShell specs={{ input: "JPG, PNG, WebP", output: "PNG", maxSize: "25 MB" }}
      title="Remove Background"
      description="Remove similar background colors with a tolerance control. Best for plain, evenly colored backgrounds; results vary with shadows and mixed colors."
      icon={Eraser}
      colorClass="bg-role-image"
    >
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone
            accept="image/*"
            onFilesSelected={handleFile}
            label="Drop your image here"
            sublabel="Upload a photo to remove its background"
          />
        ) : (
          <div className="space-y-6">
            {/* Before / After */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card className="border-border/50 bg-card/50 overflow-hidden">
                <CardContent className="p-4">
                  <p className="text-xs font-medium text-muted-foreground mb-2">Original</p>
                  <img src={previewUrl!} alt="Original image with background" className="w-full rounded-lg object-contain max-h-72" />
                </CardContent>
              </Card>
              <Card className="border-border/50 bg-card/50 overflow-hidden">
                <CardContent className="p-4">
                  <p className="text-xs font-medium text-muted-foreground mb-2">Result</p>
                  {resultUrl ? (
                    <div className="rounded-lg overflow-hidden max-h-72 flex items-center justify-center" style={{ backgroundImage: "repeating-conic-gradient(hsl(var(--muted)) 0% 25%, transparent 0% 50%)", backgroundSize: "16px 16px" }}>
                      <img src={resultUrl} alt="Image with background removed" className="w-full object-contain max-h-72" />
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-72 rounded-lg bg-muted text-muted-foreground text-sm">
                      Click "Remove Background" to preview
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Tolerance slider */}
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium text-muted-foreground">Tolerance:</span>
                  <Slider
                    value={[tolerance]}
                    onValueChange={([v]) => setTolerance(v)}
                    min={5}
                    max={80}
                    step={1}
                    className="flex-1"
                  />
                  <Badge variant="secondary">{tolerance}%</Badge>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Lower = removes only very similar colors. Higher = removes a wider range of background colors.
                </p>
              </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex gap-3 justify-center flex-wrap">
              <Button variant="outline" onClick={reset}>Choose Another</Button>
              <Button onClick={removeBackground} disabled={processing}>
                {processing ? <><RotateCw className="mr-2 h-4 w-4 animate-spin" /> Processing...</> : <><Eraser className="mr-2 h-4 w-4" /> Remove Background</>}
              </Button>
              {resultUrl && (
                <Button variant="secondary" onClick={handleDownload}>
                  <Download className="mr-2 h-4 w-4" /> Download PNG
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </ToolPageShell>
  );
};

export default RemoveBackground;
