import { useState, useCallback, useRef } from "react";
import { Download, RotateCw, Minimize2 } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import { useToolRun } from "@/hooks/useToolRun";
import { toast } from "sonner";

const formatBytes = (bytes: number) => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
};

const WebpCompressor = () => {
  const { run } = useToolRun("webp-compressor");
  const [file, setFile] = useState<File | null>(null);
  const [quality, setQuality] = useState(75);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [processing, setProcessing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setResultBlob(null);
  }, []);

  const compress = useCallback(async () => {
    if (!file) return;
    setProcessing(true);
    await run(async () => {
      const img = new window.Image();
      img.src = URL.createObjectURL(file);
      await img.decode();
      const canvas = canvasRef.current!;
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const blob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Export failed")), "image/webp", quality / 100)
      );
      setResultBlob(blob);
      const pct = Math.round((1 - blob.size / file.size) * 100);
      toast.success(pct > 0 ? `Reduced by ${pct}%` : "Converted");
    }, { bytesIn: file.size, errorToast: "Could not compress to WebP" });
    setProcessing(false);
  }, [file, quality, run]);

  const download = () => {
    if (resultBlob && file) saveAs(resultBlob, file.name.replace(/\.[^.]+$/, "-compressed.webp"));
  };

  return (
    <ToolPageLayout title="WebP Compressor" description="Compress images to WebP with adjustable quality" icon={Minimize2} colorClass="bg-tool-webp-compress">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" sublabel="Supports JPG, PNG, WebP and more" />
        ) : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-4 flex justify-center">
                {previewUrl && <img src={previewUrl} alt="WebP image preview" className="max-h-[300px] rounded-lg object-contain" />}
              </CardContent>
            </Card>
            <canvas ref={canvasRef} className="hidden" />
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-foreground">Quality</label>
                  <span className="text-sm text-muted-foreground">{quality}%</span>
                </div>
                <Slider value={[quality]} onValueChange={([v]) => setQuality(v)} min={10} max={100} step={1} />
                {file && <p className="text-xs text-muted-foreground">Original: {formatBytes(file.size)}{resultBlob && ` → Compressed: ${formatBytes(resultBlob.size)} (${Math.round((1 - resultBlob.size / file.size) * 100)}% smaller)`}</p>}
              </CardContent>
            </Card>
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={() => { setFile(null); setPreviewUrl(null); setResultBlob(null); }}>Choose Another</Button>
              <Button onClick={compress} disabled={processing}>{processing ? <><RotateCw className="mr-2 h-4 w-4 animate-spin" />Compressing...</> : "Compress"}</Button>
              {resultBlob && <Button onClick={download}><Download className="mr-2 h-4 w-4" />Download</Button>}
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your image", "Adjust WebP quality level", "Click Compress", "Download the compressed WebP"]} />
        <FAQSection toolName="WebP Compressor" />
        <RelatedToolsGrid currentToolHref="/webp-compressor" />
      </div>
    </ToolPageLayout>
  );
};

export default WebpCompressor;
