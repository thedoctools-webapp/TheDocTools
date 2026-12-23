import { useCallback, useRef, useState, useEffect, useId } from "react";
import { Upload, FileText, Image, AlertCircle, Clipboard } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { detectFileKind, kindMatchesAccept } from "@/lib/fileSignature";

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
  const hintId = useId();

  const acceptTokens = accept
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  const humanAccept = acceptTokens
    .map((t) => (t.startsWith(".") ? t.slice(1).toUpperCase() : t))
    .join(", ");

  const matchesAccept = useCallback(
    (file: File) => {
      if (acceptTokens.length === 0) return true;
      const name = file.name.toLowerCase();
      const type = (file.type || "").toLowerCase();
      return acceptTokens.some((tok) => {
        if (tok.startsWith(".")) return name.endsWith(tok);
        if (tok.endsWith("/*")) return type.startsWith(tok.slice(0, -1));
        return type === tok;
      });
    },
    [acceptTokens]
  );

  const handleFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList) return;
      setError(null);
      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;

      if (incoming.length > maxFiles) {
        setError(`You can add up to ${maxFiles} file${maxFiles === 1 ? "" : "s"} at a time. Please try again with fewer files.`);
        toast.error(`Too many files. Limit is ${maxFiles}.`);
        return;
      }

      const empty = incoming.filter((f) => f.size === 0);
      if (empty.length > 0) {
        setError(`"${empty[0].name}" is empty (0 bytes). Please choose a different file.`);
        return;
      }

      const wrongType = incoming.filter((f) => !matchesAccept(f));
      if (wrongType.length > 0) {
        setError(
          `"${wrongType[0].name}" is not a supported file type. This tool accepts ${humanAccept || "the listed formats"}.`
        );
        return;
      }

      const oversized = incoming.filter((f) => f.size > maxSizeMB * 1024 * 1024);
      if (oversized.length > 0) {
        const sizeMB = (oversized[0].size / (1024 * 1024)).toFixed(1);
        setError(
          `"${oversized[0].name}" is ${sizeMB} MB, which is over the ${maxSizeMB} MB limit. Try compressing it first or split it into smaller files.`
        );
        return;
      }

      // Magic-byte validation: reject files whose real bytes don't match the
      // accept list (defends against .exe renamed to .pdf, etc.).
      (async () => {
        for (const f of incoming) {
          try {
            const kind = await detectFileKind(f);
            if (!kindMatchesAccept(kind, acceptTokens)) {
              setError(
                `"${f.name}" is not what it claims to be. The file contents don't match ${humanAccept || "the supported formats"}.`
              );
              toast.error("File signature mismatch");
              return;
            }
          } catch {
            // If we can't read the header, fall through — extension/MIME already passed.
          }
        }
        onFilesSelected(incoming);
      })();
    },
    [maxFiles, maxSizeMB, onFilesSelected, matchesAccept, humanAccept, acceptTokens]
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
        aria-describedby={hintId}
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
          "group relative flex cursor-pointer flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed px-4 py-8 sm:p-12 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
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
          <p id={hintId} className="mt-1 text-sm text-muted-foreground">
            {sublabel ??
              (multiple
                ? `Up to ${maxFiles} files · Max ${maxSizeMB} MB each`
                : `One file at a time · Max ${maxSizeMB} MB`)}
          </p>
          <p className="mt-1.5 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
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
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive-text"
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
