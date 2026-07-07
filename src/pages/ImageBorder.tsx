import { Frame } from "lucide-react";
import { useState, useCallback, useRef, useEffect } from "react";
import { Download, RotateCw } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useToolRun } from "@/hooks/useToolRun";
import { toast } from "sonner";

const ImageBorder = () => {
  const { run } = useToolRun("image-border");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [borderWidth, setBorderWidth] = useState(20);
  const [borderColor, setBorderColor] = useState("#000000");
  const [processing, setProcessing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0]; if (!f) return;
    const url = URL.createObjectURL(f);
    setFile(f); setPreviewUrl(url);
    const img = new window.Image(); img.onload = () => setImgEl(img); img.src = url;
  }, []);

  useEffect(() => {
    if (!imgEl || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const bw = borderWidth;
    canvas.width = imgEl.width + bw * 2;
    canvas.height = imgEl.height + bw * 2;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = borderColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imgEl, bw, bw);
  }, [imgEl, borderWidth, borderColor]);

  const handleDownload = async () => {
    if (!canvasRef.current || !file) return;
    setProcessing(true);
    await run(async () => {
      const blob: Blob = await new Promise((resolve, reject) =>
        canvasRef.current!.toBlob((b) => b ? resolve(b) : reject(new Error("Export failed")), "image/png")
      );
      saveAs(blob, file.name.replace(/\.[^.]+$/, "-bordered.png"));
      toast.success("Border added");
    }, { bytesIn: file.size, errorToast: "Could not add border" });
    setProcessing(false);
  };

  const reset = () => { if (previewUrl) URL.revokeObjectURL(previewUrl); setFile(null); setPreviewUrl(null); setImgEl(null); };

  return (
    <ToolPageLayout title="Image Border" description="Add customizable borders with adjustable width and color to your images." icon={Frame} colorClass="bg-tool-image-border">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" /> : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50 overflow-hidden">
              <CardContent className="p-4 flex justify-center">
                <canvas ref={canvasRef} className="max-h-[400px] max-w-full rounded-lg" />
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between"><label className="text-sm font-medium">Border Width</label><span className="text-sm text-muted-foreground">{borderWidth}px</span></div>
                  <Slider value={[borderWidth]} onValueChange={([v]) => setBorderWidth(v)} min={1} max={100} step={1} />
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-sm font-medium">Color</label>
                  <Input type="color" value={borderColor} onChange={(e) => setBorderColor(e.target.value)} className="w-16 h-10 p-1 cursor-pointer" />
                  <Input value={borderColor} onChange={(e) => setBorderColor(e.target.value)} className="w-28" />
                </div>
              </CardContent>
            </Card>
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={reset}>Choose Another</Button>
              <Button onClick={handleDownload} disabled={processing}>{processing ? "Processing..." : <><Download className="mr-2 h-4 w-4" />Download</>}</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your image", "Adjust border width and color", "Download the bordered image"]} />
        <FAQSection toolName="Image Border" />
        <RelatedToolsGrid currentToolHref="/image-border" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageBorder;
