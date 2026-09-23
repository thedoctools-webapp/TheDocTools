import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Download, Trash2, Image, FileImage, Settings2, Sparkles, Archive, Repeat } from "lucide-react";
import JSZip from "jszip";
import { saveAs } from "file-saver";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import DuplicateFilesBanner from "@/components/DuplicateFilesBanner";

interface ConvertedFile {
  id: string;
  originalFile: File;
  originalSize: number;
  convertedBlob: Blob | null;
  convertedSize: number;
  previewUrl: string;
  convertedUrl: string | null;
  status: "pending" | "converting" | "done" | "error";
  error?: string;
}

type OutputFormat = "jpeg" | "png" | "webp" | "gif" | "bmp" | "ico";

const formats: { value: OutputFormat; label: string; lossy: boolean }[] = [
  { value: "jpeg", label: "JPG", lossy: true },
  { value: "png", label: "PNG", lossy: false },
  { value: "webp", label: "WEBP", lossy: true },
  { value: "gif", label: "GIF", lossy: false },
  { value: "bmp", label: "BMP", lossy: false },
  { value: "ico", label: "ICO", lossy: false },
];

const qualityPresets = [
  { label: "Low", value: 0.5 },
  { label: "Medium", value: 0.75 },
  { label: "High", value: 0.9 },
  { label: "Max", value: 1 },
];

const formatBytes = (bytes: number): string => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
};

const getFileExtension = (format: OutputFormat): string => {
  return format === "jpeg" ? "jpg" : format;
};

const ImageConverter = () => {
  const { duplicates, check } = useDuplicateDetector();
  const [files, setFiles] = useState<ConvertedFile[]>([]);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("webp");
  const [quality, setQuality] = useState(0.9);
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState(0);

  const selectedFormat = formats.find((f) => f.value === outputFormat);
  const isLossy = selectedFormat?.lossy ?? false;

  const handleFilesSelected = useCallback((selectedFiles: File[]) => {
    const newFiles: ConvertedFile[] = selectedFiles.map((file) => ({
      id: crypto.randomUUID(),
      originalFile: file,
      originalSize: file.size,
      convertedBlob: null,
      convertedSize: 0,
      previewUrl: URL.createObjectURL(file),
      convertedUrl: null,
      status: "pending",
    }));
    setFiles((prev) => {
      const next = [...prev, ...newFiles];
      check(next.map((f) => f.originalFile));
      return next;
    });
  }, [check]);

  const removeFile = useCallback((id: string) => {
    setFiles((prev) => {
      const file = prev.find((f) => f.id === id);
      if (file) {
        URL.revokeObjectURL(file.previewUrl);
        if (file.convertedUrl) URL.revokeObjectURL(file.convertedUrl);
      }
      const next = prev.filter((f) => f.id !== id);
      check(next.map((f) => f.originalFile));
      return next;
    });
  }, [check]);

  const convertImage = async (file: File, format: OutputFormat, quality: number): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        
        // For ICO, limit size to 256x256
        if (format === "ico") {
          const maxSize = 256;
          const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
        } else {
          canvas.width = img.width;
          canvas.height = img.height;
        }

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not get canvas context"));
          return;
        }

        // Fill white background for JPEG (no transparency support)
        if (format === "jpeg") {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const mimeType = format === "ico" ? "image/png" : `image/${format}`;
        const qualityValue = isLossy ? quality : undefined;

        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error("Conversion failed"));
            }
          },
          mimeType,
          qualityValue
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

    const pendingFiles = files.filter((f) => f.status === "pending" || f.status === "error");
    
    for (let i = 0; i < pendingFiles.length; i++) {
      const file = pendingFiles[i];
      
      setFiles((prev) =>
        prev.map((f) => (f.id === file.id ? { ...f, status: "converting" } : f))
      );

      try {
        const convertedBlob = await convertImage(file.originalFile, outputFormat, quality);
        const convertedUrl = URL.createObjectURL(convertedBlob);

        setFiles((prev) =>
          prev.map((f) =>
            f.id === file.id
              ? {
                  ...f,
                  convertedBlob,
                  convertedSize: convertedBlob.size,
                  convertedUrl,
                  status: "done",
                }
              : f
          )
        );
      } catch (error) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === file.id
              ? { ...f, status: "error", error: (error as Error).message }
              : f
          )
        );
      }

      setProgress(((i + 1) / pendingFiles.length) * 100);
    }

    setIsConverting(false);
  };

  const downloadFile = (file: ConvertedFile) => {
    if (!file.convertedBlob) return;
    const ext = getFileExtension(outputFormat);
    const name = file.originalFile.name.replace(/\.[^.]+$/, `.${ext}`);
    saveAs(file.convertedBlob, name);
  };

  const downloadAll = async () => {
    const completedFiles = files.filter((f) => f.status === "done" && f.convertedBlob);
    if (completedFiles.length === 0) return;

    if (completedFiles.length === 1) {
      downloadFile(completedFiles[0]);
      return;
    }

    const zip = new JSZip();
    const ext = getFileExtension(outputFormat);

    completedFiles.forEach((file) => {
      if (file.convertedBlob) {
        const name = file.originalFile.name.replace(/\.[^.]+$/, `.${ext}`);
        zip.file(name, file.convertedBlob);
      }
    });

    const zipBlob = await zip.generateAsync({ type: "blob" });
    saveAs(zipBlob, `converted-images.zip`);
  };

  const clearAll = () => {
    files.forEach((file) => {
      URL.revokeObjectURL(file.previewUrl);
      if (file.convertedUrl) URL.revokeObjectURL(file.convertedUrl);
    });
    setFiles([]);
    setProgress(0);
  };

  const completedCount = files.filter((f) => f.status === "done").length;
  const totalSavings = files
    .filter((f) => f.status === "done")
    .reduce((acc, f) => acc + (f.originalSize - f.convertedSize), 0);

  return (
    <ToolPageShell
      title="Image Converter"
      description="Convert images between JPG, PNG, WEBP, GIF, BMP, and ICO formats. Fast, free, and works entirely in your browser."
      icon={Repeat}
      colorClass="bg-role-image"
    >
      <div className="mx-auto max-w-4xl space-y-8">
        {/* Format & Quality Settings */}
        <Card className="border-border/50 bg-card/50 backdrop-blur">
          <CardContent className="p-6">
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-3">
                <Settings2 className="h-5 w-5 text-muted-foreground" />
                <span className="font-medium">Output Format:</span>
                <Select value={outputFormat} onValueChange={(v) => setOutputFormat(v as OutputFormat)}>
                  <SelectTrigger aria-label="Output format" className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {formats.map((format) => (
                      <SelectItem key={format.value} value={format.value}>
                        {format.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {isLossy && (
                <div className="flex flex-1 flex-wrap items-center gap-3">
                  <span className="text-sm text-muted-foreground">Quality:</span>
                  <div className="flex flex-wrap gap-2">
                    {qualityPresets.map((preset) => (
                      <Button
                        key={preset.value}
                        size="sm"
                        variant={quality === preset.value ? "default" : "outline"}
                        onClick={() => setQuality(preset.value)}
                      >
                        {preset.label}
                      </Button>
                    ))}
                  </div>
                  <Slider
                    aria-label="Output quality"
                    value={[quality]}
                    onValueChange={([v]) => setQuality(v)}
                    min={0.1}
                    max={1}
                    step={0.05}
                    className="w-32"
                  />
                  <Badge variant="secondary">{Math.round(quality * 100)}%</Badge>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Upload Zone */}
        {files.length === 0 ? (
          <FileUploadZone
            accept="image/*"
            multiple
            maxFiles={50}
            maxSizeMB={50}
            onFilesSelected={handleFilesSelected}
            label="Drop your images here"
            sublabel="Supports JPG, PNG, WEBP, GIF, BMP, TIFF, AVIF • Up to 50 files"
          />
        ) : (
          <div className="space-y-4">
            <DuplicateFilesBanner duplicates={duplicates} />
            {/* File List */}
            <div className="grid gap-3 sm:grid-cols-2">
              <AnimatePresence mode="popLayout">
                {files.map((file) => (
                  <motion.div
                    key={file.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="group relative flex items-center gap-3 rounded-xl border border-border bg-card p-3"
                  >
                    <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg bg-muted">
                      <img
                        src={file.previewUrl}
                        alt={file.originalFile.name}
                        className="h-full w-full object-cover"
                      />
                      {file.status === "converting" && (
                        <div className="absolute inset-0 flex items-center justify-center bg-background/80">
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          >
                            <Sparkles className="h-5 w-5 text-primary" />
                          </motion.div>
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{file.originalFile.name}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{formatBytes(file.originalSize)}</span>
                        {file.status === "done" && (
                          <>
                            <span>→</span>
                            <span className={file.convertedSize < file.originalSize ? "text-success" : "text-warning"}>
                              {formatBytes(file.convertedSize)}
                            </span>
                            {file.convertedSize < file.originalSize && (
                              <Badge variant="secondary" className="text-[10px]">
                                -{Math.round((1 - file.convertedSize / file.originalSize) * 100)}%
                              </Badge>
                            )}
                          </>
                        )}
                      </div>
                      {file.status === "error" && (
                        <p className="text-xs text-destructive">{file.error}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {file.status === "done" && (
                        <Button size="icon" variant="ghost" onClick={() => downloadFile(file)} aria-label="Download file">
                          <Download className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => removeFile(file.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* Add More Files */}
            <div className="flex justify-center">
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => e.target.files && handleFilesSelected(Array.from(e.target.files))}
                />
                <Button variant="outline" asChild>
                  <span>
                    <Image className="mr-2 h-4 w-4" />
                    Add More Images
                  </span>
                </Button>
              </label>
            </div>

            {/* Progress Bar */}
            {isConverting && (
              <div className="space-y-2">
                <Progress value={progress} className="h-2" />
                <p className="text-center text-sm text-muted-foreground">
                  Converting... {Math.round(progress)}%
                </p>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-muted/50 p-4">
              <div className="text-sm text-muted-foreground">
                {completedCount > 0 ? (
                  <span>
                    {completedCount} of {files.length} converted
                    {totalSavings > 0 && (
                      <span className="ml-2 text-success">
                        (saved {formatBytes(totalSavings)})
                      </span>
                    )}
                  </span>
                ) : (
                  <span>{files.length} image(s) ready</span>
                )}
              </div>

              <div className="flex gap-2">
                <Button variant="outline" onClick={clearAll}>
                  Clear All
                </Button>
                {completedCount > 0 && (
                  <Button variant="secondary" onClick={downloadAll}>
                    <Archive className="mr-2 h-4 w-4" />
                    Download {completedCount > 1 ? "All (ZIP)" : ""}
                  </Button>
                )}
                <Button onClick={handleConvert} disabled={isConverting || files.every((f) => f.status === "done")}>
                  <FileImage className="mr-2 h-4 w-4" />
                  {isConverting ? "Converting..." : `Convert to ${selectedFormat?.label}`}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Format Info */}
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { title: "Fast & Private", desc: "All conversion happens in your browser. No uploads to servers." },
            { title: "Batch Processing", desc: "Convert multiple images at once with a single click." },
            { title: "Quality Control", desc: "Adjust compression for the perfect balance of size and quality." },
          ].map((item) => (
            <Card key={item.title} className="border-border/50 bg-card/50">
              <CardContent className="p-4 text-center">
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{item.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </ToolPageShell>
  );
};

export default ImageConverter;
