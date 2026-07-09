import { useState, useCallback } from "react";
import { Download, RotateCw, Minimize2, Archive, Trash2 } from "lucide-react";
import { saveAs } from "file-saver";
import JSZip from "jszip";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent } from "@/components/ui/card";
import { useToolRun } from "@/hooks/useToolRun";
import { runBatch } from "@/lib/batchProcess";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import DuplicateFilesBanner from "@/components/DuplicateFilesBanner";
import { toast } from "sonner";

const formatBytes = (bytes: number) => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
};

interface OutItem { name: string; blob: Blob }

const rescalePng = async (file: File, scale: number): Promise<Blob> => {
  const img = new window.Image();
  img.src = URL.createObjectURL(file);
  await img.decode();
  const canvas = document.createElement("canvas");
  const s = scale / 100;
  canvas.width = Math.max(1, Math.round(img.width * s));
  canvas.height = Math.max(1, Math.round(img.height * s));
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return await new Promise((resolve, reject) =>
    canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Export failed")), "image/png")
  );
};

const PngCompressor = () => {
  const { run } = useToolRun("png-compressor");
  const { duplicates, check, reset: resetDupes } = useDuplicateDetector();
  const [files, setFiles] = useState<File[]>([]);
  const [scale, setScale] = useState(100);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentName, setCurrentName] = useState("");
  const [outputs, setOutputs] = useState<OutItem[]>([]);

  const handleFiles = useCallback((selected: File[]) => {
    setFiles((prev) => {
      const next = [...prev, ...selected];
      check(next);
      return next;
    });
    setOutputs([]);
  }, [check]);

  const removeFile = (idx: number) => setFiles((prev) => {
    const next = prev.filter((_, i) => i !== idx);
    check(next);
    return next;
  });

  const compress = useCallback(async () => {
    if (!files.length) return;
    setProcessing(true);
    setProgress(0);
    setOutputs([]);
    const bytesIn = files.reduce((n, f) => n + f.size, 0);
    await run(async () => {
      const { outputs: batchOuts, errors } = await runBatch({
        files,
        process: async (file) => {
          const blob = await rescalePng(file, scale);
          return { name: file.name.replace(/\.[^.]+$/, "-compressed.png"), data: new Uint8Array(await blob.arrayBuffer()) };
        },
        onProgress: (pct, _i, name) => { setProgress(pct); setCurrentName(name); },
      });
      const items: OutItem[] = batchOuts.map((o) => ({ name: o.name, blob: new Blob([o.data as BlobPart], { type: "image/png" }) }));
      setOutputs(items);
      if (errors.length) toast.warning(`${errors.length} of ${files.length} file(s) failed`);
      if (items.length) toast.success(`Compressed ${items.length} PNG file(s)`);
    }, { bytesIn, errorToast: "Could not compress PNGs" });
    setProcessing(false);
  }, [files, scale, run]);

  const downloadOne = (o: OutItem) => saveAs(o.blob, o.name);
  const downloadAll = async () => {
    if (outputs.length === 1) return downloadOne(outputs[0]);
    const zip = new JSZip();
    outputs.forEach((o) => zip.file(o.name, o.blob));
    saveAs(await zip.generateAsync({ type: "blob" }), "compressed-pngs.zip");
  };
  const clear = () => { setFiles([]); setOutputs([]); setProgress(0); resetDupes(); };

  const totalIn = files.reduce((n, f) => n + f.size, 0);
  const totalOut = outputs.reduce((n, o) => n + o.blob.size, 0);

  return (
    <ToolPageShell specs={{ input: "PNG", output: "PNG", maxSize: "25 MB", batch: "20 files" }} title="PNG Compressor" description="Compress PNG images by reducing dimensions | batch up to 20" icon={Minimize2} colorClass="bg-role-image">
      <div className="mx-auto max-w-4xl space-y-8">
        {!files.length ? (
          <FileUploadZone accept="image/png" multiple maxFiles={20} maxSizeMB={25} onFilesSelected={handleFiles} label="Drop your PNG images here" />
        ) : (
          <div className="space-y-6">
            <DuplicateFilesBanner duplicates={duplicates} />
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-4 space-y-2">
                {files.map((f, i) => (
                  <div key={i} className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate">{f.name}</span>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-xs text-muted-foreground">{formatBytes(f.size)}</span>
                      {!processing && !outputs.length && (
                        <Button size="icon" variant="ghost" aria-label="Remove file" onClick={() => removeFile(i)} className="h-7 w-7">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-foreground">Scale (applied to all)</label>
                  <span className="text-sm text-muted-foreground">{scale}%</span>
                </div>
                <Slider value={[scale]} onValueChange={([v]) => setScale(v)} min={10} max={100} step={5} />
                <p className="text-xs text-muted-foreground">
                  Original total: {formatBytes(totalIn)}
                  {outputs.length > 0 && ` → Compressed: ${formatBytes(totalOut)}`}
                </p>
              </CardContent>
            </Card>
            {processing && (
              <div className="space-y-2">
                <Progress value={progress} className="h-2" />
                <p className="text-center text-xs text-muted-foreground">Compressing {currentName} | {Math.round(progress)}%</p>
              </div>
            )}
            <div className="flex gap-3 justify-center flex-wrap">
              <Button variant="outline" onClick={clear} disabled={processing}>Clear All</Button>
              {!outputs.length && <Button onClick={compress} disabled={processing}>{processing ? <><RotateCw className="mr-2 h-4 w-4 animate-spin" />Compressing...</> : `Compress ${files.length} file${files.length > 1 ? "s" : ""}`}</Button>}
              {outputs.length > 0 && (
                <Button onClick={downloadAll}>
                  {outputs.length > 1 ? <><Archive className="mr-2 h-4 w-4" />Download All (ZIP)</> : <><Download className="mr-2 h-4 w-4" />Download</>}
                </Button>
              )}
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload one or more PNG images", "Adjust scale percentage (applied to all)", "Click Compress", "Download individually or as a ZIP"]} />
        <FAQSection toolName="PNG Compressor" />
        <RelatedToolsGrid currentToolHref="/png-compressor" />
      </div>
    </ToolPageShell>
  );
};

export default PngCompressor;
