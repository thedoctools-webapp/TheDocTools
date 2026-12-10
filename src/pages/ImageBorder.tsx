import { Frame, Download, Archive } from "lucide-react";
import { useState, useCallback, useRef, useEffect } from "react";
import { saveAs } from "file-saver";
import JSZip from "jszip";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToolRun } from "@/hooks/useToolRun";
import { runBatch } from "@/lib/batchProcess";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import DuplicateFilesBanner from "@/components/DuplicateFilesBanner";
import { toast } from "sonner";
import { paintable } from "@/tools/shared/ColorControls";
import { parseColor, toHex } from "@/tools/shared/colorMath";

interface OutItem { name: string; data: Uint8Array }

const borderOne = (file: File, bw: number, color: string): Promise<OutItem> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width + bw * 2;
      canvas.height = img.height + bw * 2;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, bw, bw);
      canvas.toBlob(async (b) => {
        URL.revokeObjectURL(url);
        if (!b) return reject(new Error("Export failed"));
        const buf = new Uint8Array(await b.arrayBuffer());
        resolve({ name: file.name.replace(/\.[^.]+$/, "-bordered.png"), data: buf });
      }, "image/png");
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Load failed")); };
    img.src = url;
  });

const ImageBorder = () => {
  const { run } = useToolRun("image-border");
  const [files, setFiles] = useState<File[]>([]);
  const [previewImg, setPreviewImg] = useState<HTMLImageElement | null>(null);
  const [borderWidth, setBorderWidth] = useState(20);
  const [borderColor, setBorderColor] = useState("#000000");
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outputs, setOutputs] = useState<OutItem[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The canvas silently keeps its previous colour when handed text it cannot read, so the typed colour is read first.
  const borderPaint = paintable(borderColor);

  const { duplicates, check } = useDuplicateDetector();

  const handleFiles = useCallback((fs: File[]) => {
    if (!fs.length) return;
    setFiles(fs); check(fs); setOutputs([]);
    const img = new window.Image();
    img.onload = () => setPreviewImg(img);
    img.src = URL.createObjectURL(fs[0]);
  }, [check]);

  useEffect(() => {
    if (!previewImg || !canvasRef.current || !borderPaint) return;
    const canvas = canvasRef.current;
    canvas.width = previewImg.width + borderWidth * 2;
    canvas.height = previewImg.height + borderWidth * 2;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = borderPaint;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(previewImg, borderWidth, borderWidth);
  }, [previewImg, borderWidth, borderPaint]);

  const handleProcess = async () => {
    if (!files.length || !borderPaint) return;
    setProcessing(true); setProgress(0); setOutputs([]);
    const bytesIn = files.reduce((s, f) => s + f.size, 0);
    await run(async () => {
      const res = await runBatch({
        files,
        process: (f) => borderOne(f, borderWidth, borderPaint),
        onProgress: (p) => setProgress(p),
      });
      setOutputs(res.outputs);
      if (res.errors.length) toast.warning(`${res.errors.length} of ${files.length} failed`);
      if (res.outputs.length) toast.success(`Added border to ${res.outputs.length} image${res.outputs.length > 1 ? "s" : ""}`);
      if (!res.outputs.length) throw new Error("All files failed");
    }, { bytesIn, errorToast: "Could not add borders" });
    setProcessing(false);
  };

  const downloadAll = async () => {
    if (outputs.length === 1) return saveAs(new Blob([outputs[0].data as BlobPart], { type: "image/png" }), outputs[0].name);
    const zip = new JSZip();
    outputs.forEach((o) => zip.file(o.name, o.data));
    saveAs(await zip.generateAsync({ type: "blob" }), "bordered-images.zip");
  };

  const reset = () => { setFiles([]); setPreviewImg(null); setOutputs([]); setProgress(0); };

  return (
    <ToolPageLayout title="Image Border" description="Add customizable borders to one or many images." icon={Frame} colorClass="bg-role-image">
      <div className="mx-auto max-w-4xl space-y-8">
        {!files.length ? (
          <FileUploadZone accept="image/*" multiple maxFiles={20} maxSizeMB={25} onFilesSelected={handleFiles} label="Drop your images here" sublabel="Up to 20 files" />
        ) : (
          <div className="space-y-6">
            <DuplicateFilesBanner duplicates={duplicates} />
            <Card className="border-border/50 bg-card/50 overflow-hidden">
              <CardContent className="p-4 flex flex-col items-center gap-2">
                <canvas ref={canvasRef} className="max-h-[360px] max-w-full rounded-lg" />
                {files.length > 1 && <p className="text-xs text-muted-foreground">Preview shows first of {files.length} files. Same border applies to all.</p>}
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
                  <Input type="color" aria-label="Border colour picker" value={borderPaint ? toHex({ ...parseColor(borderColor), a: 1 }) : "#000000"} onChange={(e) => setBorderColor(e.target.value)} className="w-16 h-10 p-1 cursor-pointer" />
                  <Input value={borderColor} onChange={(e) => setBorderColor(e.target.value)} className="w-40" aria-label="Border colour as text" aria-invalid={!borderPaint} autoCapitalize="none" spellCheck={false} />
                </div>
                {!borderPaint && <p role="alert" className="text-sm text-destructive">"{borderColor}" is not a colour this tool reads. Write it as #000000, #000, rgb(0, 0, 0), hsl(0, 0%, 0%) or a colour name such as navy.</p>}
              </CardContent>
            </Card>
            {processing && (
              <div className="space-y-2 max-w-md mx-auto">
                <Progress value={progress} className="h-2" />
                <p className="text-center text-xs text-muted-foreground">Adding borders... {Math.round(progress)}%</p>
              </div>
            )}
            {outputs.length > 0 && !processing && (
              <div className="rounded-xl border border-border bg-muted/40 p-4 flex items-center justify-center gap-3">
                <span className="text-sm">{outputs.length} file{outputs.length > 1 ? "s" : ""} ready</span>
                <Button variant="secondary" onClick={downloadAll}><Archive className="mr-2 h-4 w-4" />Download {outputs.length > 1 ? "All (ZIP)" : ""}</Button>
              </div>
            )}
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={reset}>Choose Others</Button>
              <Button onClick={handleProcess} disabled={processing || !borderPaint}>{processing ? "Processing..." : <><Download className="mr-2 h-4 w-4" />Add Border to {files.length > 1 ? `${files.length} Images` : "Image"}</>}</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload one or many images", "Adjust border width and color", "Download bordered images (ZIP for batches)"]} />
        <FAQSection toolName="Image Border" />
        <RelatedToolsGrid currentToolHref="/image-border" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageBorder;
