import { useState } from "react";
import { Copy } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Stage = "upload" | "options" | "processing" | "done";

const DuplicatePdfPages = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [pageRange, setPageRange] = useState("1");
  const [copies, setCopies] = useState("2");

  const handleFileSelected = (files: File[]) => { setFile(files[0]); setStage("options"); };

  const handleProcess = async () => {
    if (!file) return;
    setStage("processing"); setProgress(20);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const newDoc = await PDFDocument.create();
      const totalPages = srcDoc.getPageCount();
      // Parse page range
      const pagesToDupe = new Set<number>();
      pageRange.split(",").forEach(part => {
        const trimmed = part.trim();
        if (trimmed.includes("-")) {
          const [s, e] = trimmed.split("-").map(Number);
          for (let i = s; i <= Math.min(e, totalPages); i++) pagesToDupe.add(i - 1);
        } else {
          const n = Number(trimmed) - 1;
          if (n >= 0 && n < totalPages) pagesToDupe.add(n);
        }
      });

      for (let i = 0; i < totalPages; i++) {
        const [page] = await newDoc.copyPages(srcDoc, [i]);
        newDoc.addPage(page);
        if (pagesToDupe.has(i)) {
          for (let c = 1; c < Number(copies); c++) {
            const [dup] = await newDoc.copyPages(srcDoc, [i]);
            newDoc.addPage(dup);
          }
        }
      }
      setProgress(90);
      setResult(await newDoc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to duplicate pages.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Duplicate PDF Pages" description="Duplicate specific pages within your PDF" icon={Copy} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "options" && (
        <div className="space-y-4 py-6 max-w-sm mx-auto">
          <div><Label>Pages to duplicate (e.g. 1,3,5-7)</Label><Input value={pageRange} onChange={e => setPageRange(e.target.value)} className="mt-1" /></div>
          <div><Label>Number of copies per page</Label><Input type="number" min={2} max={20} value={copies} onChange={e => setCopies(e.target.value)} className="mt-1" /></div>
          <Button onClick={handleProcess} size="lg" className="w-full">Duplicate Pages</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Duplicating pages..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`duplicated_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default DuplicatePdfPages;
