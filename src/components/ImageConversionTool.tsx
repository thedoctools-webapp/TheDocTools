import { assertSavedAs } from "@/lib/pictureExport";
import { useState, useCallback } from "react";
import { Download, Trash2, Sparkles, Archive, LucideIcon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useToolRun } from "@/hooks/useToolRun";
import { toast } from "sonner";

interface ConvertedFile {
  id: string;
  originalFile: File;
  originalSize: number;
  convertedBlob: Blob | null;
  convertedSize: number;
  previewUrl: string;
  status: "pending" | "converting" | "done" | "error";
  error?: string;
}

const formatBytes = (bytes: number): string => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
};

interface ImageConversionToolProps {
  title: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  inputAccept: string;
  inputLabel: string;
  outputMime: string;
  outputExt: string;
  quality?: number;
  href: string;
}

const ImageConversionTool = ({
  title,
  description,
  icon,
  colorClass,
  inputAccept,
  inputLabel,
  outputMime,
  outputExt,
  quality = 0.92,
  href,
}: ImageConversionToolProps) => {
  const toolName = href.replace(/^\//, "") || "image-convert";
  const { run } = useToolRun(toolName);
  const [files, setFiles] = useState<ConvertedFile[]>([]);
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFilesSelected = useCallback((selectedFiles: File[]) => {
    const newFiles: ConvertedFile[] = selectedFiles.map((file) => ({
      id: crypto.randomUUID(),
      originalFile: file,
      originalSize: file.size,
      convertedBlob: null,
      convertedSize: 0,
      previewUrl: URL.createObjectURL(file),
      status: "pending",
    }));
    setFiles((prev) => [...prev, ...newFiles]);
  }, []);

  const removeFile = useCallback((id: string) => {
    setFiles((prev) => {
      const file = prev.find((f) => f.id === id);
      if (file) URL.revokeObjectURL(file.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  }, []);

  const convertImage = async (file: File): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) { reject(new Error("Canvas error")); return; }
        if (outputMime === "image/jpeg") {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0);
        canvas.toBlob(
          (blob) => { try { resolve(assertSavedAs(blob, outputMime)); } catch (e) { reject(e); } },
          outputMime,
          outputMime === "image/png" ? undefined : quality
        );
      };
      img.onerror = () => reject(new Error("Failed to load image"));
      img.src = URL.createObjectURL(file);
    });
  };

  const handleConvert = async () => {
    if (files.length === 0) return;
    setIsConverting(true);
    setProgress(0);
    const pending = files.filter((f) => f.status !== "done");
    const bytesIn = pending.reduce((sum, f) => sum + f.originalSize, 0);
    await run(async () => {
      let failures = 0;
      for (let i = 0; i < pending.length; i++) {
        const file = pending[i];
        setFiles((prev) => prev.map((f) => (f.id === file.id ? { ...f, status: "converting" } : f)));
        try {
          const blob = await convertImage(file.originalFile);
          setFiles((prev) => prev.map((f) => f.id === file.id ? { ...f, convertedBlob: blob, convertedSize: blob.size, status: "done" } : f));
        } catch (error) {
          failures++;
          setFiles((prev) => prev.map((f) => f.id === file.id ? { ...f, status: "error", error: (error as Error).message } : f));
        }
        setProgress(((i + 1) / pending.length) * 100);
      }
      if (failures === pending.length && pending.length > 0) throw new Error("All conversions failed");
      const done = pending.length - failures;
      if (done > 0) toast.success(`Converted ${done} file${done > 1 ? "s" : ""} to ${outputExt.toUpperCase()}`);
    }, { bytesIn, errorToast: "Conversion failed" });
    setIsConverting(false);
  };

  const downloadFile = (file: ConvertedFile) => {
    if (!file.convertedBlob) return;
    saveAs(file.convertedBlob, file.originalFile.name.replace(/\.[^.]+$/, `.${outputExt}`));
  };

  const downloadAll = async () => {
    const done = files.filter((f) => f.status === "done" && f.convertedBlob);
    if (done.length === 1) { downloadFile(done[0]); return; }
    const zip = new JSZip();
    done.forEach((f) => { if (f.convertedBlob) zip.file(f.originalFile.name.replace(/\.[^.]+$/, `.${outputExt}`), f.convertedBlob); });
    saveAs(await zip.generateAsync({ type: "blob" }), `converted-${outputExt}.zip`);
  };

  const clearAll = () => {
    files.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    setFiles([]);
    setProgress(0);
  };

  const completedCount = files.filter((f) => f.status === "done").length;

  return (
    <ToolPageLayout title={title} description={description} icon={icon} colorClass={colorClass}>
      <div className="mx-auto max-w-4xl space-y-8">
        {files.length === 0 ? (
          <FileUploadZone
            accept={inputAccept}
            multiple
            maxFiles={50}
            maxSizeMB={50}
            onFilesSelected={handleFilesSelected}
            label={inputLabel}
            sublabel={`Drop files or click to browse · Max 50MB per file`}
          />
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <AnimatePresence mode="popLayout">
                {files.map((file) => (
                  <motion.div key={file.id} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                    className="group relative flex items-center gap-3 rounded-xl border border-border bg-card p-3">
                    <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg bg-muted">
                      <img src={file.previewUrl} alt={file.originalFile.name} className="h-full w-full object-cover" />
                      {file.status === "converting" && (
                        <div className="absolute inset-0 flex items-center justify-center bg-background/80">
                          <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}>
                            <Sparkles className="h-5 w-5 text-primary" />
                          </motion.div>
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{file.originalFile.name}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{formatBytes(file.originalSize)}</span>
                        {file.status === "done" && (<><span>→</span><span>{formatBytes(file.convertedSize)}</span></>)}
                      </div>
                      {file.status === "error" && <p className="text-xs text-destructive">{file.error}</p>}
                    </div>
                    <div className="flex items-center gap-1">
                      {file.status === "done" && <Button size="icon" variant="ghost" aria-label={`Download ${file.originalFile.name}`} onClick={() => downloadFile(file)}><Download className="h-4 w-4" aria-hidden="true" /></Button>}
                      <Button size="icon" variant="ghost" aria-label={`Remove ${file.originalFile.name}`} className="text-muted-foreground hover:text-destructive" onClick={() => removeFile(file.id)}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {isConverting && (
              <div className="space-y-2">
                <Progress value={progress} className="h-2" />
                <p className="text-center text-sm text-muted-foreground">Converting... {Math.round(progress)}%</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-muted/50 p-4">
              <span className="text-sm text-muted-foreground">
                {completedCount > 0 ? `${completedCount} of ${files.length} converted` : `${files.length} file(s) ready`}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" onClick={clearAll}>Clear All</Button>
                {completedCount > 0 && <Button variant="secondary" onClick={downloadAll}><Archive className="mr-2 h-4 w-4" />Download {completedCount > 1 ? "All (ZIP)" : ""}</Button>}
                <Button onClick={handleConvert} disabled={isConverting || files.every((f) => f.status === "done")}>
                  {isConverting ? "Converting..." : `Convert to ${outputExt.toUpperCase()}`}
                </Button>
              </div>
            </div>
          </div>
        )}

        <HowToUseSection steps={[
          `Upload your ${inputAccept.replace("image/", "").replace("*", "")} image(s)`,
          "Click the Convert button to process",
          `Download your ${outputExt.toUpperCase()} file(s)`,
          "Use Download All for batch ZIP downloads",
        ]} />
        <FAQSection toolName={title} />
        <RelatedToolsGrid currentToolHref={href} />
      </div>
    </ToolPageLayout>
  );
};

export default ImageConversionTool;
