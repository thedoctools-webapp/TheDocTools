import { useState } from "react";
import { Trash2 } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import PdfThumbnailGrid from "@/components/PdfThumbnailGrid";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "select" | "processing" | "done";

const RemovePages = () => {
  const { run } = useToolRun("remove-pages");
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await PDFDocument.load(bytes);
      setPageCount(doc.getPageCount());
      setSelected(new Set());
      setStage("select");
    } catch { toast.error("Failed to load PDF."); }
  };

  const togglePage = (i: number) => {
    setSelected(prev => { const next = new Set(prev); if (next.has(i)) next.delete(i); else next.add(i); return next; });
  };

  const handleRemove = async () => {
    if (!file) return;
    setStage("processing"); setProgress(10);
    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const srcDoc = await PDFDocument.load(bytes);
      const newDoc = await PDFDocument.create();
      const keep = Array.from({ length: pageCount }, (_, i) => i).filter(i => !selected.has(i));
      const pages = await newDoc.copyPages(srcDoc, keep);
      pages.forEach(p => newDoc.addPage(p));
      setProgress(80);
      return await newDoc.save();
    }, { bytesIn: file.size, errorToast: "Failed to remove pages" });
    if (out) { setResult(out); setStage("done"); } else { setStage("select"); }
  };

  const handleReset = () => { setFile(null); setSelected(new Set()); setResult(null); setStage("upload"); };

  return (
    <ToolPageShell specs={{ input: "PDF", output: "PDF", maxSize: "100 MB" }} title="Remove Pages" description="Delete unwanted pages from your PDF" icon={Trash2} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "select" && file && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6">
            <p className="text-sm text-muted-foreground mb-4">
              <strong className="text-foreground">{file.name}</strong> — Click pages to mark for removal ({selected.size} selected)
            </p>
            <PdfThumbnailGrid file={file} pageCount={pageCount} selectedPages={selected} onTogglePage={togglePage} selectionMode="exclude" />
          </div>
          <div className="flex justify-center">
            <Button onClick={handleRemove} size="lg" disabled={selected.size === 0 || selected.size === pageCount} variant="destructive">
              Remove {selected.size} page{selected.size !== 1 ? "s" : ""}
            </Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Removing pages..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`trimmed_${file?.name}`} onReset={handleReset} />}
    </ToolPageShell>
  );
};

export default RemovePages;
