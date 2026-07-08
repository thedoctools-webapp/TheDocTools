import { RotateCw } from "lucide-react";
import { useState, useCallback } from "react";
import { Download } from "lucide-react";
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

const ImageRotator = () => {
  const { run } = useToolRun("image-rotator");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0]; if (!f) return;
    const url = URL.createObjectURL(f);
    setFile(f); setPreviewUrl(url); setRotation(0);
    const img = new window.Image(); img.onload = () => setImgEl(img); img.src = url;
  }, []);

  const handleDownload = async () => {
    if (!imgEl || !file) return;
    setProcessing(true);
    await run(async () => {
      const rad = (rotation * Math.PI) / 180;
      const sin = Math.abs(Math.sin(rad)), cos = Math.abs(Math.cos(rad));
      const w = imgEl.width * cos + imgEl.height * sin;
      const h = imgEl.width * sin + imgEl.height * cos;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w); canvas.height = Math.round(h);
      const ctx = canvas.getContext("2d")!;
      ctx.translate(w / 2, h / 2); ctx.rotate(rad);
      ctx.drawImage(imgEl, -imgEl.width / 2, -imgEl.height / 2);
      const blob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Export failed")), "image/png")
      );
      saveAs(blob, file.name.replace(/\.[^.]+$/, `-rotated.png`));
      toast.success("Image rotated");
    }, { bytesIn: file.size, errorToast: "Could not rotate image" });
    setProcessing(false);
  };

  const reset = () => { if (previewUrl) URL.revokeObjectURL(previewUrl); setFile(null); setPreviewUrl(null); setImgEl(null); };

  return (
    <ToolPageLayout title="Image Rotator" description="Rotate images by 90°, 180°, or 270°. Quick and easy rotation tool." icon={RotateCw} colorClass="bg-tool-image-rotate">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" /> : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50 overflow-hidden">
              <CardContent className="p-4 flex justify-center">
                <img src={previewUrl!} alt="Rotated image preview" className="max-h-[300px] max-w-full rounded-lg transition-transform duration-300" style={{ transform: `rotate(${rotation}deg)` }} />
              </CardContent>
            </Card>
            <div className="flex gap-2 justify-center flex-wrap">
              {[90, 180, 270].map((deg) => (
                <Button key={deg} variant={rotation === deg ? "default" : "outline"} onClick={() => setRotation(deg)}>Rotate {deg}°</Button>
              ))}
              <Button variant="outline" onClick={() => setRotation(0)}>Reset</Button>
            </div>
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={reset}>Choose Another</Button>
              <Button onClick={handleDownload} disabled={processing}>{processing ? "Processing..." : <><Download className="mr-2 h-4 w-4" />Download</>}</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your image", "Select rotation angle", "Download the rotated image"]} />
        <FAQSection toolName="Image Rotator" />
        <RelatedToolsGrid currentToolHref="/image-rotator" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageRotator;
