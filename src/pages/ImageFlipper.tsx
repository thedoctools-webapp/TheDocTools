import { FlipHorizontal } from "lucide-react";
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

const ImageFlipper = () => {
  const { run } = useToolRun("image-flipper");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0]; if (!f) return;
    const url = URL.createObjectURL(f);
    setFile(f); setPreviewUrl(url); setFlipH(false); setFlipV(false);
    const img = new window.Image(); img.onload = () => setImgEl(img); img.src = url;
  }, []);

  const handleDownload = async () => {
    if (!imgEl || !file) return;
    setProcessing(true);
    await run(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = imgEl.width; canvas.height = imgEl.height;
      const ctx = canvas.getContext("2d")!;
      ctx.translate(flipH ? canvas.width : 0, flipV ? canvas.height : 0);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(imgEl, 0, 0);
      const blob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Export failed")), "image/png")
      );
      saveAs(blob, file.name.replace(/\.[^.]+$/, "-flipped.png"));
      toast.success("Image flipped");
    }, { bytesIn: file.size, errorToast: "Could not flip image" });
    setProcessing(false);
  };

  const reset = () => { if (previewUrl) URL.revokeObjectURL(previewUrl); setFile(null); setPreviewUrl(null); };

  return (
    <ToolPageLayout title="Image Flipper" description="Flip images horizontally or vertically with one click." icon={FlipHorizontal} colorClass="bg-tool-image-flip">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" /> : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50 overflow-hidden">
              <CardContent className="p-4 flex justify-center">
                <img src={previewUrl!} alt="Preview" className="max-h-[300px] max-w-full rounded-lg transition-transform duration-300"
                  style={{ transform: `scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})` }} />
              </CardContent>
            </Card>
            <div className="flex gap-2 justify-center">
              <Button variant={flipH ? "default" : "outline"} onClick={() => setFlipH(!flipH)}>Flip Horizontal</Button>
              <Button variant={flipV ? "default" : "outline"} onClick={() => setFlipV(!flipV)}>Flip Vertical</Button>
            </div>
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={reset}>Choose Another</Button>
              <Button onClick={handleDownload} disabled={processing}>{processing ? "Processing..." : <><Download className="mr-2 h-4 w-4" />Download</>}</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your image", "Choose horizontal or vertical flip", "Download the flipped image"]} />
        <FAQSection toolName="Image Flipper" />
        <RelatedToolsGrid currentToolHref="/image-flipper" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageFlipper;
