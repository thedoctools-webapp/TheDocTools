import { useCallback, useRef, useState } from "react";
import { Upload, FileText, Image } from "lucide-react";
import { cn } from "@/lib/utils";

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
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList) return;
      const files = Array.from(fileList).slice(0, maxFiles);
      const valid = files.filter((f) => f.size <= maxSizeMB * 1024 * 1024);
      if (valid.length > 0) onFilesSelected(valid);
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

  const isImage = accept.includes("image");

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={onDrop}
      onClick={() => inputRef.current?.click()}
      className={cn(
        "group relative flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed p-12 transition-all duration-200",
        isDragging
          ? "border-primary bg-primary/5 scale-[1.01]"
          : "border-border hover:border-primary/50 hover:bg-muted/50"
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <div
        className={cn(
          "flex h-16 w-16 items-center justify-center rounded-2xl bg-muted transition-transform group-hover:scale-110",
        )}
      >
        {isDragging ? (
          <Upload className={cn("h-8 w-8", colorClass)} />
        ) : isImage ? (
          <Image className={cn("h-8 w-8", colorClass)} />
        ) : (
          <FileText className={cn("h-8 w-8", colorClass)} />
        )}
      </div>
      <div className="text-center">
        <p className="text-lg font-semibold text-foreground">{label}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {sublabel || `or click to browse · Max ${maxSizeMB}MB per file`}
        </p>
      </div>
    </div>
  );
};

export default FileUploadZone;
