import { RotateCw, Download, Archive } from "lucide-react";
import { useState, useCallback } from "react";
import { saveAs } from "file-saver";
import JSZip from "jszip";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToolRun } from "@/hooks/useToolRun";
import { runBatch } from "@/lib/batchProcess";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import DuplicateFilesBanner from "@/components/DuplicateFilesBanner";
import { toast } from "sonner";

interface OutItem { name: string; data: Uint8Array }

const rotateOne = (file: File, rotation: number): Promise<OutItem> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const rad = (rotation * Math.PI) / 180;
      const sin = Math.abs(Math.sin(rad)), cos = Math.abs(Math.cos(rad));
      const w = img.width * cos + img.height * sin;
      const h = img.width * sin + img.height * cos;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w); canvas.height = Math.round(h);
      const ctx = canvas.getContext("2d")!;
      ctx.translate(w / 2, h / 2); ctx.rotate(rad);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      canvas.toBlob(async (b) => {
        URL.revokeObjectURL(url);
        if (!b) return reject(new Error("Export failed"));
        const buf = new Uint8Array(await b.arrayBuffer());
        resolve({ name: file.name.replace(/\.[^.]+$/, "-rotated.png"), data: buf });
      }, "image/png");
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Load failed")); };
    img.src = url;
  });

const ImageRotator = () => {
  const { run } = useToolRun("image-rotator");
  const [files, setFiles] = useState<File[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outputs, setOutputs] = useState<OutItem[]>([]);

  const { duplicates, check } = useDuplicateDetector();

  const handleFiles = useCallback((fs: File[]) => {
    if (!fs.length) return;
    setFiles(fs); check(fs);
    setOutputs([]);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(fs[0]));
    setRotation(0);
  }, [previewUrl, check]);

  const handleProcess = async () => {
    if (!files.length) return;
    if (!rotation) { toast.error("Pick a rotation angle"); return; }
    setProcessing(true); setProgress(0); setOutputs([]);
    const bytesIn = files.reduce((s, f) => s + f.size, 0);
    await run(async () => {
      const res = await runBatch({
        files,
        process: (f) => rotateOne(f, rotation),
        onProgress: (p) => setProgress(p),
      });
      setOutputs(res.outputs);
      if (res.errors.length) toast.warning(`${res.errors.length} of ${files.length} failed`);
      if (res.outputs.length) toast.success(`Rotated ${res.outputs.length} image${res.outputs.length > 1 ? "s" : ""}`);
      if (!res.outputs.length) throw new Error("All files failed");
    }, { bytesIn, errorToast: "Could not rotate images" });
    setProcessing(false);
  };

  const downloadOne = (o: OutItem) => saveAs(new Blob([o.data as BlobPart], { type: "image/png" }), o.name);
  const downloadAll = async () => {
    if (outputs.length === 1) return downloadOne(outputs[0]);
    const zip = new JSZip();
    outputs.forEach((o) => zip.file(o.name, o.data));
    saveAs(await zip.generateAsync({ type: "blob" }), "rotated-images.zip");
  };

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFiles([]); setPreviewUrl(null); setOutputs([]); setProgress(0); setRotation(0);
  };

  return (
    <ToolPageLayout title="Image Rotator" description="Rotate one or many images by 90°, 180°, or 270°." icon={RotateCw} colorClass="bg-role-image">
      <div className="mx-auto max-w-4xl space-y-8">
        {!files.length ? (
          <FileUploadZone accept="image/*" multiple maxFiles={20} maxSizeMB={25} onFilesSelected={handleFiles} label="Drop your images here" sublabel="Up to 20 files" />
        ) : (
          <div className="space-y-6">
            <DuplicateFilesBanner duplicates={duplicates} />
            <Card className="border-border/50 bg-card/50 overflow-hidden">
              <CardContent className="p-4 flex flex-col items-center gap-2">
                <img src={previewUrl!} alt="Rotated preview" className="max-h-[280px] max-w-full rounded-lg transition-transform duration-300" style={{ transform: `rotate(${rotation}deg)` }} />
                {files.length > 1 && <p className="text-xs text-muted-foreground">Preview shows first of {files.length} files. Same rotation applies to all.</p>}
              </CardContent>
            </Card>
            <div className="flex gap-2 justify-center flex-wrap">
              {[90, 180, 270].map((deg) => (
                <Button key={deg} variant={rotation === deg ? "default" : "outline"} onClick={() => setRotation(deg)}>Rotate {deg}°</Button>
              ))}
              <Button variant="outline" onClick={() => setRotation(0)}>Reset</Button>
            </div>
            {processing && (
              <div className="space-y-2 max-w-md mx-auto">
                <Progress value={progress} className="h-2" />
                <p className="text-center text-xs text-muted-foreground">Rotating... {Math.round(progress)}%</p>
              </div>
            )}
            {outputs.length > 0 && !processing && (
              <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2">
                <p className="text-sm text-center">{outputs.length} file{outputs.length > 1 ? "s" : ""} ready</p>
                <div className="flex justify-center gap-2">
                  <Button variant="secondary" onClick={downloadAll}><Archive className="mr-2 h-4 w-4" />Download {outputs.length > 1 ? "All (ZIP)" : ""}</Button>
                </div>
              </div>
            )}
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={reset}>Choose Others</Button>
              <Button onClick={handleProcess} disabled={processing}>{processing ? "Processing..." : <><Download className="mr-2 h-4 w-4" />Rotate {files.length > 1 ? `${files.length} Images` : "Image"}</>}</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload one or many images", "Select rotation angle", "Download rotated images (ZIP for batches)"]} />
        <FAQSection toolName="Image Rotator" />
        <RelatedToolsGrid currentToolHref="/image-rotator" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageRotator;
