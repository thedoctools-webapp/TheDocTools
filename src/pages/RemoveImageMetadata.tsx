import { useState, useCallback, useRef } from "react";
import { Download, RotateCw, Eraser } from "lucide-react";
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

const formatBytes = (bytes: number) => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
};

const RemoveImageMetadata = () => {
  const { run } = useToolRun("remove-image-metadata");
  const [file, setFile] = useState<File | null>(null);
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

  const stripMetadata = useCallback(async () => {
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
      const isJpg = file.type === "image/jpeg" || file.name.toLowerCase().endsWith(".jpg") || file.name.toLowerCase().endsWith(".jpeg");
      const mime = isJpg ? "image/jpeg" : "image/png";
      const blob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Export failed")), mime, isJpg ? 0.95 : undefined)
      );
      setResultBlob(blob);
      toast.success("Metadata removed");
    }, { bytesIn: file.size, errorToast: "Could not remove metadata" });
    setProcessing(false);
  }, [file, run]);

  const download = () => {
    if (resultBlob && file) {
      const ext = file.type === "image/jpeg" ? ".jpg" : ".png";
      saveAs(resultBlob, file.name.replace(/\.[^.]+$/, `-clean${ext}`));
    }
  };

  return (
    <ToolPageLayout title="Remove Image Metadata" description="Strip EXIF and metadata from images for privacy" icon={Eraser} colorClass="bg-tool-remove-metadata">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" sublabel="Remove EXIF, GPS, camera data and more" />
        ) : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-4 flex justify-center">
                {previewUrl && <img src={previewUrl} alt="Uploaded image preview" className="max-h-[300px] rounded-lg object-contain" />}
              </CardContent>
            </Card>
            <canvas ref={canvasRef} className="hidden" />
            {file && (
              <p className="text-center text-sm text-muted-foreground">
                Original: {formatBytes(file.size)}{resultBlob && ` → Clean: ${formatBytes(resultBlob.size)}`}
              </p>
            )}
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={() => { setFile(null); setPreviewUrl(null); setResultBlob(null); }}>Choose Another</Button>
              <Button onClick={stripMetadata} disabled={processing}>{processing ? <><RotateCw className="mr-2 h-4 w-4 animate-spin" />Processing...</> : "Remove Metadata"}</Button>
              {resultBlob && <Button onClick={download}><Download className="mr-2 h-4 w-4" />Download Clean Image</Button>}
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your image", "Click Remove Metadata", "EXIF, GPS and camera data are stripped", "Download the clean image"]} />
        <FAQSection toolName="Remove Image Metadata" />
        <RelatedToolsGrid currentToolHref="/remove-image-metadata" />
      </div>
    </ToolPageLayout>
  );
};

export default RemoveImageMetadata;
