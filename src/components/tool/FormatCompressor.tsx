import { assertSavedAs } from "@/lib/pictureExport";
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

export type CompressFormat = "jpg" | "png" | "webp";

const FORMATS: Record<CompressFormat, { label: string; mime: string; ext: string; accept: string; control: "quality" | "scale"; tagline: string }> = {
  jpg: { label: "JPG", mime: "image/jpeg", ext: "jpg", accept: "image/jpeg,image/jpg", control: "quality", tagline: "Compress JPG images to reduce file size" },
  png: { label: "PNG", mime: "image/png", ext: "png", accept: "image/png", control: "scale", tagline: "Compress PNG images by reducing dimensions" },
  webp: { label: "WebP", mime: "image/webp", ext: "webp", accept: "image/*", control: "quality", tagline: "Compress images to WebP with adjustable quality" },
};

const encode = async (file: File, format: CompressFormat, amount: number): Promise<Blob> => {
  const f = FORMATS[format];
  const img = new window.Image();
  const url = URL.createObjectURL(file);
  img.src = url;
  try { await img.decode(); } finally { URL.revokeObjectURL(url); }
  const s = f.control === "scale" ? amount / 100 : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * s));
  canvas.height = Math.max(1, Math.round(img.height * s));
  const ctx = canvas.getContext("2d")!;
  if (format === "jpg") { ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return await new Promise((resolve, reject) =>
    canvas.toBlob((b) => { try { resolve(assertSavedAs(b, f.mime)); } catch (e) { reject(e); } }, f.mime, f.control === "quality" ? amount / 100 : undefined)
  );
};

const FormatCompressor = ({ format }: { format: CompressFormat }) => {
  const f = FORMATS[format];
  const slug = `${format}-compressor`;
  const { run } = useToolRun(slug);
  const { duplicates, check, reset: resetDupes } = useDuplicateDetector();
  const [files, setFiles] = useState<File[]>([]);
  const [quality, setQuality] = useState(f.control === "scale" ? 100 : 75);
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
          const blob = await encode(file, format, quality);
          return { name: file.name.replace(/\.[^.]+$/, `-compressed.${f.ext}`), data: new Uint8Array(await blob.arrayBuffer()) };
        },
        onProgress: (pct, _i, name) => { setProgress(pct); setCurrentName(name); },
      });
      const items: OutItem[] = batchOuts.map((o) => ({ name: o.name, blob: new Blob([o.data as BlobPart], { type: f.mime }) }));
      setOutputs(items);
      if (errors.length) toast.warning(`${errors.length} of ${files.length} file(s) failed`);
      if (items.length) {
        const totalIn = files.reduce((n, f) => n + f.size, 0);
        const totalOut = items.reduce((n, o) => n + o.blob.size, 0);
        const pct = Math.round((1 - totalOut / totalIn) * 100);
        toast.success(pct > 0 ? `Compressed ${items.length} file(s), reduced by ${pct}%` : `Compressed ${items.length} file(s)`);
      }
    }, { bytesIn, errorToast: `Could not compress ${f.label} files` });
    setProcessing(false);
  }, [files, quality, run, format, f]);

  const downloadOne = (o: OutItem) => saveAs(o.blob, o.name);

  const downloadAll = async () => {
    if (outputs.length === 1) return downloadOne(outputs[0]);
    const zip = new JSZip();
    outputs.forEach((o) => zip.file(o.name, o.blob));
    saveAs(await zip.generateAsync({ type: "blob" }), `compressed-${f.ext}s.zip`);
  };

  const clear = () => { setFiles([]); setOutputs([]); setProgress(0); resetDupes(); };

  const totalIn = files.reduce((n, f) => n + f.size, 0);
  const totalOut = outputs.reduce((n, o) => n + o.blob.size, 0);

  return (
    <ToolPageShell specs={{ input: format === "webp" ? "JPG, PNG, WebP" : f.label, output: f.label, maxSize: "25 MB", batch: "20 files" }} title={`${f.label} Compressor`} description={`${f.tagline} | batch up to 20`} icon={Minimize2} colorClass="bg-role-image">
      <div className="mx-auto max-w-4xl space-y-8">
        {!files.length ? (
          <FileUploadZone accept={f.accept} multiple maxFiles={20} maxSizeMB={25} onFilesSelected={handleFiles} label={`Drop your ${format === "webp" ? "" : f.label + " "}images here`} />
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
                  <label className="text-sm font-medium text-foreground">{f.control === "scale" ? "Scale" : "Quality"} (applied to all)</label>
                  <span className="text-sm text-muted-foreground">{quality}%</span>
                </div>
                <Slider value={[quality]} onValueChange={([v]) => setQuality(v)} min={10} max={100} step={f.control === "scale" ? 5 : 1} />
                <p className="text-xs text-muted-foreground">
                  Original total: {formatBytes(totalIn)}
                  {outputs.length > 0 && ` → Compressed: ${formatBytes(totalOut)} (${Math.round((1 - totalOut / totalIn) * 100)}% smaller)`}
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
        <HowToUseSection steps={[`Upload one or more ${f.label} images`, f.control === "scale" ? "Adjust scale percentage (applied to all)" : "Adjust compression quality (applied to all)", "Click Compress", "Download individually or as a ZIP"]} />
        <FAQSection toolName={`${f.label} Compressor`} />
        <RelatedToolsGrid currentToolHref={`/${slug}`} />
      </div>
    </ToolPageShell>
  );
};

export default FormatCompressor;
