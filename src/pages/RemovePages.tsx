import { useState } from "react";
import { Trash2 } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Stage = "upload" | "select" | "processing" | "done";

const RemovePages = () => {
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
    } catch (err) {
      console.error("Failed to load PDF:", err);
      toast.error("Failed to load this PDF. It may be corrupted or encrypted.");
    }
  };

  const togglePage = (i: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  };

  const handleRemove = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(10);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const srcDoc = await PDFDocument.load(bytes);
      const newDoc = await PDFDocument.create();
      const keep = Array.from({ length: pageCount }, (_, i) => i).filter((i) => !selected.has(i));
      const pages = await newDoc.copyPages(srcDoc, keep);
      pages.forEach((p) => newDoc.addPage(p));
      setProgress(80);
      const pdfBytes = await newDoc.save();
      setResult(pdfBytes);
      setStage("done");
    } catch (err) {
      console.error("Remove pages failed:", err);
      toast.error("Failed to remove pages. Please try another file.");
      setStage("select");
    }
  };

  const handleReset = () => { setFile(null); setSelected(new Set()); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Remove Pages" description="Delete unwanted pages from your PDF" icon={Trash2} colorClass="bg-tool-remove">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "select" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6">
            <p className="text-sm text-muted-foreground mb-4"><strong className="text-foreground">{file?.name}</strong> — Click pages to mark for removal</p>
            <div className="grid grid-cols-5 gap-3 sm:grid-cols-6 md:grid-cols-8">
              {Array.from({ length: pageCount }, (_, i) => (
                <button key={i} onClick={() => togglePage(i)} className={cn("flex h-16 w-full items-center justify-center rounded-lg border text-sm font-bold transition-all", selected.has(i) ? "border-destructive bg-destructive/10 text-destructive line-through" : "bg-muted/50 text-muted-foreground hover:bg-muted")}>
                  {i + 1}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleRemove} size="lg" disabled={selected.size === 0 || selected.size === pageCount}>
              Remove {selected.size} page{selected.size !== 1 ? "s" : ""}
            </Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Removing pages..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`trimmed_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default RemovePages;
