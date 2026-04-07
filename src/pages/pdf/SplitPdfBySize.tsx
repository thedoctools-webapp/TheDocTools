import { useState } from "react";
import { Scissors } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadZipResult from "@/components/DownloadZipResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Stage = "upload" | "options" | "processing" | "done";

const SplitPdfBySize = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<{ name: string; data: Uint8Array }[]>([]);
  const [maxSizeMb, setMaxSizeMb] = useState("5");

  const handleFileSelected = (files: File[]) => { setFile(files[0]); setStage("options"); };

  const handleProcess = async () => {
    if (!file) return;
    setStage("processing"); setProgress(10);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const maxBytes = Number(maxSizeMb) * 1024 * 1024;
      const parts: { name: string; data: Uint8Array }[] = [];
      let currentDoc = await PDFDocument.create();
      let partNum = 1;

      for (let i = 0; i < srcDoc.getPageCount(); i++) {
        const [page] = await currentDoc.copyPages(srcDoc, [i]);
        currentDoc.addPage(page);
        const saved = await currentDoc.save();
        if (saved.length > maxBytes && currentDoc.getPageCount() > 1) {
          // Remove last page and save
          currentDoc.removePage(currentDoc.getPageCount() - 1);
          parts.push({ name: `part_${partNum}.pdf`, data: await currentDoc.save() });
          partNum++;
          currentDoc = await PDFDocument.create();
          const [p] = await currentDoc.copyPages(srcDoc, [i]);
          currentDoc.addPage(p);
        }
        setProgress(10 + Math.round((i / srcDoc.getPageCount()) * 80));
      }
      if (currentDoc.getPageCount() > 0) {
        parts.push({ name: `part_${partNum}.pdf`, data: await currentDoc.save() });
      }
      setResults(parts);
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to split PDF.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResults([]); setStage("upload"); };

  return (
    <ToolPageLayout title="Split PDF by Size" description="Split a PDF into parts with a maximum file size" icon={Scissors} colorClass="bg-tool-split">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
      {stage === "options" && (
        <div className="space-y-4 py-6 max-w-sm mx-auto">
          <div><Label>Maximum size per part (MB)</Label><Input type="number" min={1} max={100} value={maxSizeMb} onChange={e => setMaxSizeMb(e.target.value)} className="mt-1" /></div>
          <Button onClick={handleProcess} size="lg" className="w-full">Split by Size</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Splitting PDF..." />}
      {stage === "done" && <DownloadZipResult files={results} zipName={`split_${file?.name?.replace('.pdf', '')}.zip`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default SplitPdfBySize;
