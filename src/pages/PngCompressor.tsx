import { useState, useCallback, useRef } from "react";
import { Download, RotateCw, Minimize2 } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageShell from "@/components/ToolPageShell";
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

const PngCompressor = () => {
  const { run } = useToolRun("png-compressor");
  const [file, setFile] = useState<File | null>(null);
  const [scale, setScale] = useState(100);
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
      const s = scale / 100;
      canvas.width = Math.round(img.width * s);
      canvas.height = Math.round(img.height * s);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Export failed")), "image/png")
      );
      setResultBlob(blob);
      toast.success("PNG compressed");
    }, { bytesIn: file.size, errorToast: "Could not compress PNG" });
    setProcessing(false);
  }, [file, scale, run]);

  const download = () => {
    if (resultBlob && file) saveAs(resultBlob, file.name.replace(/\.[^.]+$/, "-compressed.png"));
  };

  return (
    <ToolPageShell specs={{ input: "PNG", output: "PNG", maxSize: "25 MB", batch: "20 files" }} title="PNG Compressor" description="Compress PNG images by reducing dimensions" icon={Minimize2} colorClass="bg-tool-png-compress">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/png" onFilesSelected={handleFile} label="Drop your PNG image here" sublabel="Supports PNG files" />
        ) : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-4 flex justify-center">
                {previewUrl && <img src={previewUrl} alt="PNG image preview" className="max-h-[300px] rounded-lg object-contain" />}
              </CardContent>
            </Card>
            <canvas ref={canvasRef} className="hidden" />
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-foreground">Scale</label>
                  <span className="text-sm text-muted-foreground">{scale}%</span>
                </div>
                <Slider value={[scale]} onValueChange={([v]) => setScale(v)} min={10} max={100} step={5} />
                {file && <p className="text-xs text-muted-foreground">Original: {formatBytes(file.size)}{resultBlob && ` → Compressed: ${formatBytes(resultBlob.size)}`}</p>}
              </CardContent>
            </Card>
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={() => { setFile(null); setPreviewUrl(null); setResultBlob(null); }}>Choose Another</Button>
              <Button onClick={compress} disabled={processing}>{processing ? <><RotateCw className="mr-2 h-4 w-4 animate-spin" />Compressing...</> : "Compress"}</Button>
              {resultBlob && <Button onClick={download}><Download className="mr-2 h-4 w-4" />Download</Button>}
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your PNG image", "Adjust scale percentage", "Click Compress", "Download the compressed file"]} />
        <FAQSection toolName="PNG Compressor" />
        <RelatedToolsGrid currentToolHref="/png-compressor" />
      </div>
    </ToolPageShell>
  );
};

export default PngCompressor;
