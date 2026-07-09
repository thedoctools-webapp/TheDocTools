import { useState, useCallback } from "react";
import { Download, RotateCw, Eraser, Archive, Trash2 } from "lucide-react";
import { saveAs } from "file-saver";
import JSZip from "jszip";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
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

const stripOne = async (file: File): Promise<{ blob: Blob; name: string; mime: string }> => {
  const img = new window.Image();
  img.src = URL.createObjectURL(file);
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const isJpg = file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name);
  const mime = isJpg ? "image/jpeg" : "image/png";
  const ext = isJpg ? ".jpg" : ".png";
  const blob: Blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Export failed")), mime, isJpg ? 0.95 : undefined)
  );
  return { blob, name: file.name.replace(/\.[^.]+$/, `-clean${ext}`), mime };
};

const RemoveImageMetadata = () => {
  const { run } = useToolRun("remove-image-metadata");
  const [files, setFiles] = useState<File[]>([]);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentName, setCurrentName] = useState("");
  const [outputs, setOutputs] = useState<OutItem[]>([]);

  const { duplicates, check } = useDuplicateDetector();

  const handleFiles = useCallback((selected: File[]) => {
    setFiles((prev) => {
      const next = [...prev, ...selected];
      check(next);
      return next;
    });
    setOutputs([]);
  }, [check]);

  const removeFile = (idx: number) => setFiles((prev) => prev.filter((_, i) => i !== idx));

  const strip = useCallback(async () => {
    if (!files.length) return;
    setProcessing(true);
    setProgress(0);
    setOutputs([]);
    const bytesIn = files.reduce((n, f) => n + f.size, 0);
    const mimeMap: string[] = [];
    await run(async () => {
      const { outputs: batchOuts, errors } = await runBatch({
        files,
        process: async (file) => {
          const { blob, name, mime } = await stripOne(file);
          mimeMap.push(mime);
          return { name, data: new Uint8Array(await blob.arrayBuffer()) };
        },
        onProgress: (pct, _i, name) => { setProgress(pct); setCurrentName(name); },
      });
      const items: OutItem[] = batchOuts.map((o, i) => ({
        name: o.name,
        blob: new Blob([o.data as BlobPart], { type: mimeMap[i] || "image/png" }),
      }));
      setOutputs(items);
      if (errors.length) toast.warning(`${errors.length} of ${files.length} file(s) failed`);
      if (items.length) toast.success(`Removed metadata from ${items.length} file(s)`);
    }, { bytesIn, errorToast: "Could not remove metadata" });
    setProcessing(false);
  }, [files, run]);

  const downloadOne = (o: OutItem) => saveAs(o.blob, o.name);
  const downloadAll = async () => {
    if (outputs.length === 1) return downloadOne(outputs[0]);
    const zip = new JSZip();
    outputs.forEach((o) => zip.file(o.name, o.blob));
    saveAs(await zip.generateAsync({ type: "blob" }), "clean-images.zip");
  };
  const clear = () => { setFiles([]); setOutputs([]); setProgress(0); };

  const totalIn = files.reduce((n, f) => n + f.size, 0);
  const totalOut = outputs.reduce((n, o) => n + o.blob.size, 0);

  return (
    <ToolPageLayout title="Remove Image Metadata" description="Strip EXIF and metadata from images for privacy | batch up to 20" icon={Eraser} colorClass="bg-role-image">
      <div className="mx-auto max-w-4xl space-y-8">
        {!files.length ? (
          <FileUploadZone accept="image/*" multiple maxFiles={20} maxSizeMB={25} onFilesSelected={handleFiles} label="Drop your images here" sublabel="Removes EXIF, GPS, camera data and more" />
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

            <p className="text-center text-sm text-muted-foreground">
              Original total: {formatBytes(totalIn)}
              {outputs.length > 0 && ` → Clean: ${formatBytes(totalOut)}`}
            </p>

            {processing && (
              <div className="space-y-2">
                <Progress value={progress} className="h-2" />
                <p className="text-center text-xs text-muted-foreground">Processing {currentName} | {Math.round(progress)}%</p>
              </div>
            )}

            <div className="flex gap-3 justify-center flex-wrap">
              <Button variant="outline" onClick={clear} disabled={processing}>Clear All</Button>
              {!outputs.length && <Button onClick={strip} disabled={processing}>{processing ? <><RotateCw className="mr-2 h-4 w-4 animate-spin" />Processing...</> : `Remove Metadata (${files.length})`}</Button>}
              {outputs.length > 0 && (
                <Button onClick={downloadAll}>
                  {outputs.length > 1 ? <><Archive className="mr-2 h-4 w-4" />Download All (ZIP)</> : <><Download className="mr-2 h-4 w-4" />Download Clean Image</>}
                </Button>
              )}
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload one or more images", "Click Remove Metadata", "EXIF, GPS and camera data are stripped from each file", "Download individually or as a ZIP"]} />
        <FAQSection toolName="Remove Image Metadata" />
        <RelatedToolsGrid currentToolHref="/remove-image-metadata" />
      </div>
    </ToolPageLayout>
  );
};

export default RemoveImageMetadata;
