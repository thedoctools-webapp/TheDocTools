import { useState, useCallback } from "react";
import { Image } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { useToolRun } from "@/hooks/useToolRun";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import DuplicateFilesBanner from "@/components/DuplicateFilesBanner";

type Stage = "upload" | "processing" | "done";

const JpgToPdf = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const { run } = useToolRun("JPG to PDF");
  const { duplicates, check } = useDuplicateDetector();

  const handleFilesSelected = useCallback((newFiles: File[]) => {
    setFiles((prev) => {
      const next = [...prev, ...newFiles];
      check(next);
      return next;
    });
  }, [check]);

  const handleRemove = (index: number) => {
    setFiles((prev) => {
      const next = prev.filter((_, i) => i !== index);
      check(next);
      return next;
    });
  };

  const handleConvert = async () => {
    if (files.length === 0) return;
    setStage("processing");
    setProgress(0);
    const bytesIn = files.reduce((s, f) => s + f.size, 0);
    const output = await run(async () => {
      const pdfDoc = await PDFDocument.create();
      for (let i = 0; i < files.length; i++) {
        const bytes = new Uint8Array(await files[i].arrayBuffer());
        const isPng = files[i].type === "image/png" || files[i].name.toLowerCase().endsWith(".png");
        const image = isPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
        const page = pdfDoc.addPage([image.width, image.height]);
        page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
        setProgress(Math.round(((i + 1) / files.length) * 100));
      }
      return await pdfDoc.save();
    }, { bytesIn, errorToast: "Failed to build the PDF. One or more images may be corrupted." });
    if (output) { setResult(output); setStage("done"); }
    else { setStage("upload"); }
  };

  const handleReset = () => {
    setFiles([]);
    setResult(null);
    setStage("upload");
    setProgress(0);
  };

  return (
    <ToolPageShell title="JPG to PDF" description="Transform images into PDF documents" icon={Image} colorClass="bg-role-document">
      {stage === "upload" && (
        <div className="space-y-6">
          <FileUploadZone
            accept="image/jpeg,image/png,.jpg,.jpeg,.png"
            multiple
            onFilesSelected={handleFilesSelected}
            label="Drop your images here"
            sublabel="Upload JPG or PNG images to convert"
          />
          {files.length > 0 && (
            <>
              <DuplicateFilesBanner duplicates={duplicates} />
              <div className="flex flex-col gap-2">
                {files.map((file, i) => (
                  <div key={`${file.name}-${i}`} className="flex items-center gap-3 rounded-xl border bg-card p-3">
                    <Image className="h-5 w-5 shrink-0 text-role-document" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
                      <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</p>
                    </div>
                    <button onClick={() => handleRemove(i)} className="text-muted-foreground hover:text-destructive transition-colors">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex justify-center">
                <Button onClick={handleConvert} size="lg">Convert {files.length} image{files.length > 1 ? "s" : ""} to PDF</Button>
              </div>
            </>
          )}
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting images to PDF..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName="images.pdf" onReset={handleReset} />}
    </ToolPageShell>
  );
};

export default JpgToPdf;
