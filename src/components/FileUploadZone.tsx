import { useCallback, useRef, useState, useEffect } from "react";
import { Upload, FileText, Image, AlertCircle, Clipboard } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

interface FileUploadZoneProps {
  accept: string;
  multiple?: boolean;
  maxFiles?: number;
  maxSizeMB?: number;
  onFilesSelected: (files: File[]) => void;
  label?: string;
  sublabel?: string;
  colorClass?: string;
}

const FileUploadZone = ({
  accept,
  multiple = false,
  maxFiles = 20,
  maxSizeMB = 100,
  onFilesSelected,
  label = "Drop your files here",
  sublabel,
  colorClass = "text-primary",
}: FileUploadZoneProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList) return;
      setError(null);
      const files = Array.from(fileList).slice(0, maxFiles);
      const oversized = files.filter((f) => f.size > maxSizeMB * 1024 * 1024);
      if (oversized.length > 0) {
        setError(`File size exceeds the maximum allowed limit of ${maxSizeMB}MB.`);
        return;
      }
      if (files.length > 0) onFilesSelected(files);
    },
    [maxFiles, maxSizeMB, onFilesSelected]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  // Paste from clipboard
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const files: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].kind === "file") {
          const file = items[i].getAsFile();
          if (file) files.push(file);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        handleFiles(new DataTransfer().files); // trigger through our handler
        onFilesSelected(files.slice(0, maxFiles));
        toast.success("File pasted from clipboard!");
      }
    };
    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, [handleFiles, onFilesSelected, maxFiles]);

  const isImage = accept.includes("image");

  return (
    <div className="space-y-3">
      <motion.div
        role="button"
        tabIndex={0}
        aria-label={label}
        aria-describedby="file-upload-hint"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        whileHover={{ scale: 1.005 }}
        whileTap={{ scale: 0.995 }}
        className={cn(
          "group relative flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed p-12 md:p-16 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          isDragging
            ? "border-primary bg-primary/5 scale-[1.01]"
            : "border-border hover:border-primary/50 hover:bg-muted/30"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
          onChange={(e) => handleFiles(e.target.files)}
          capture={isImage ? "environment" : undefined}
        />

        <motion.div
          animate={isDragging ? { scale: 1.15, y: -4 } : { scale: 1, y: 0 }}
          className={cn(
            "flex h-16 w-16 items-center justify-center rounded-2xl bg-muted transition-colors group-hover:bg-primary/10",
          )}
        >
          {isDragging ? (
            <Upload className={cn("h-8 w-8", colorClass)} />
          ) : isImage ? (
            <Image className={cn("h-8 w-8", colorClass)} />
          ) : (
            <FileText className={cn("h-8 w-8", colorClass)} />
          )}
        </motion.div>

        <div className="text-center">
          <p className="text-lg font-semibold text-foreground">{label}</p>
          <p id="file-upload-hint" className="mt-1 text-sm text-muted-foreground">
            {sublabel || `or click to browse · Max ${maxSizeMB}MB per file`}
          </p>
          <p className="mt-1.5 flex items-center justify-center gap-1.5 text-xs text-muted-foreground/60">
            <Clipboard className="h-3 w-3" aria-hidden="true" />
            Paste from clipboard supported
          </p>
        </div>
      </motion.div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default FileUploadZone;
