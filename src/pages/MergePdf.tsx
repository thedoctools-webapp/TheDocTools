import { useState, useCallback } from "react";
import { Combine, AlertTriangle } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import SortableFileList from "@/components/SortableFileList";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { useToolRun } from "@/hooks/useToolRun";
import { useHeavyTaskWorker } from "@/hooks/useHeavyTaskWorker";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const MergePdf = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const { run } = useToolRun("Merge PDF");
  const { run: runWorker } = useHeavyTaskWorker();

  // Off-main-thread duplicate detection: hash each incoming file's bytes in
  // a Web Worker so the UI stays responsive even with 20 x 100MB PDFs.
  const handleFilesSelected = useCallback(async (newFiles: File[]) => {
    setFiles((prev) => {
      const merged = [...prev, ...newFiles];
      return merged;
    });

    try {
      const hashes = await Promise.all(
        newFiles.map(async (f) => {
          const buf = await f.arrayBuffer();
          return runWorker<string>({ op: "sha256", payload: buf });
        })
      );
      const seen = new Set<string>();
      const dupes: string[] = [];
      hashes.forEach((h, i) => {
        if (seen.has(h)) dupes.push(newFiles[i].name);
        else seen.add(h);
      });
      if (dupes.length > 0) {
        const msg = `Duplicate file${dupes.length > 1 ? "s" : ""} detected: ${dupes.join(", ")}`;
        setDuplicateWarning(msg);
        toast.warning(msg);
      } else {
        setDuplicateWarning(null);
      }
    } catch {
      // Non-fatal: worker unavailable, fall through.
    }
  }, [runWorker]);

  const handleRemove = useCallback((index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }, []);


  const handleMerge = async () => {
    if (files.length < 2) return;
    setStage("processing");
    setProgress(0);

    const bytesIn = files.reduce((s, f) => s + f.size, 0);
    const output = await run(async () => {
      const merged = await PDFDocument.create();
      for (let i = 0; i < files.length; i++) {
        const bytes = new Uint8Array(await files[i].arrayBuffer());
        const doc = await PDFDocument.load(bytes);
        const pages = await merged.copyPages(doc, doc.getPageIndices());
        pages.forEach((page) => merged.addPage(page));
        setProgress(Math.round(((i + 1) / files.length) * 100));
      }
      return await merged.save();
    }, { bytesIn, errorToast: "Failed to merge PDFs. One or more files may be corrupted or encrypted." });

    if (output) {
      setResult(output);
      setStage("done");
    } else {
      setStage("upload");
    }
  };

  const handleReset = () => {
    setFiles([]);
    setResult(null);
    setStage("upload");
    setProgress(0);
  };

  return (
    <ToolPageShell specs={{ input: "PDF", output: "PDF", maxSize: "100 MB", batch: "20 files" }}
      title="Merge PDF"
      description="Combine multiple PDFs into one document"
      icon={Combine}
      colorClass="bg-role-document"
    >
      {stage === "upload" && (
        <div className="space-y-6">
          <FileUploadZone
            accept=".pdf"
            multiple
            onFilesSelected={handleFilesSelected}
            label="Drop your PDF files here"
            sublabel="Upload 2 or more PDFs to merge · Drag to reorder"
          />
          {files.length > 0 && (
            <>
              {duplicateWarning && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 text-sm text-amber-500">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {duplicateWarning}
                </div>
              )}
              <SortableFileList files={files} onReorder={setFiles} onRemove={handleRemove} />
              <div className="flex justify-center">
                <Button onClick={handleMerge} size="lg" disabled={files.length < 2}>
                  Merge {files.length} PDFs
                </Button>
              </div>
            </>
          )}
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Merging your PDFs..." />}
      {stage === "done" && result && (
        <DownloadResult fileData={result} fileName="merged.pdf" onReset={handleReset} />
      )}
    </ToolPageShell>
  );
};

export default MergePdf;
