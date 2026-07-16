// Drop-in uploader that wires the FileUploadZone to the File Platform SDK.
import { useCallback } from "react";
import FileUploadZone from "@/components/FileUploadZone";
import { useFileUploader, type UploadTask } from "@/hooks/useFileAssets";
import type { FileBucket } from "@/lib/files/types";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";

interface Props {
  bucket?: FileBucket;
  folderId?: string | null;
  accept?: string;
  multiple?: boolean;
  maxFiles?: number;
  maxSizeMB?: number;
  onUploaded?: (tasks: UploadTask[]) => void;
  label?: string;
  sublabel?: string;
}

export function FileUploader({
  bucket = "user-files",
  folderId = null,
  accept = "*/*",
  multiple = true,
  maxFiles = 10,
  maxSizeMB = 500,
  onUploaded,
  label,
  sublabel,
}: Props) {
  const { tasks, upload } = useFileUploader({ bucket, folderId });

  const handleFiles = useCallback(
    async (files: File[]) => {
      const results = await upload(files);
      onUploaded?.(results);
    },
    [upload, onUploaded],
  );

  return (
    <div className="space-y-3">
      <FileUploadZone
        accept={accept}
        multiple={multiple}
        maxFiles={maxFiles}
        maxSizeMB={maxSizeMB}
        onFilesSelected={handleFiles}
        label={label}
        sublabel={sublabel}
      />
      {tasks.length > 0 && (
        <ul className="space-y-2">
          {tasks.map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-md border border-border bg-card px-3 py-2 text-sm">
              {t.status === "uploading" && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
              {t.status === "done" && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
              {t.status === "error" && <XCircle className="h-4 w-4 text-destructive" />}
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{t.file.name}</div>
                {t.status === "uploading" && <Progress value={t.progress} className="mt-1 h-1" />}
                {t.status === "error" && <div className="text-xs text-destructive">{t.error}</div>}
              </div>
              <span className="text-xs text-muted-foreground">
                {(t.file.size / 1024 / 1024).toFixed(1)} MB
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default FileUploader;
