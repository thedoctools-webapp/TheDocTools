import { useState, useCallback } from "react";
import { Combine } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import SortableFileList from "@/components/SortableFileList";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import DuplicateFilesBanner from "@/components/DuplicateFilesBanner";
import { Button } from "@/components/ui/button";
import { useToolRun } from "@/hooks/useToolRun";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";

type Stage = "upload" | "processing" | "done";

const MergePdf = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const { run } = useToolRun("Merge PDF");
  const { duplicates, check, reset: resetDupes } = useDuplicateDetector();

  const handleFilesSelected = useCallback(async (newFiles: File[]) => {
    const merged = [...files, ...newFiles];
    setFiles(merged);
    check(merged);
  }, [files, check]);

  const handleRemove = useCallback((index: number) => {
    setFiles((prev) => {
      const next = prev.filter((_, i) => i !== index);
      check(next);
      return next;
    });
  }, [check]);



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
