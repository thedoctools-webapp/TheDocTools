import { useState } from "react";
import { FilePlus } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Stage = "upload-main" | "upload-insert" | "options" | "processing" | "done";

const InsertPagePdf = () => {
  const [mainFile, setMainFile] = useState<File | null>(null);
  const [insertFile, setInsertFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload-main");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [afterPage, setAfterPage] = useState("1");

  const handleMainSelected = (files: File[]) => { setMainFile(files[0]); setStage("upload-insert"); };
  const handleInsertSelected = (files: File[]) => { setInsertFile(files[0]); setStage("options"); };

  const handleProcess = async () => {
    if (!mainFile || !insertFile) return;
    setStage("processing"); setProgress(20);
    try {
      const mainBytes = new Uint8Array(await mainFile.arrayBuffer());
      const insertBytes = new Uint8Array(await insertFile.arrayBuffer());
      const mainDoc = await PDFDocument.load(mainBytes, { ignoreEncryption: true });
      const insertDoc = await PDFDocument.load(insertBytes, { ignoreEncryption: true });
      const insertPages = await mainDoc.copyPages(insertDoc, insertDoc.getPageIndices());
      const pos = Math.min(Math.max(0, parseInt(afterPage)), mainDoc.getPageCount());
      insertPages.forEach((p, i) => mainDoc.insertPage(pos + i, p));
      setProgress(80);
      setResult(await mainDoc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to insert pages.");
      setStage("upload-main");
    }
  };

  const handleReset = () => { setMainFile(null); setInsertFile(null); setResult(null); setStage("upload-main"); };

  return (
    <ToolPageLayout title="Insert Page into PDF" description="Insert pages from another PDF at a specific position" icon={FilePlus} colorClass="bg-tool-organize">
      {stage === "upload-main" && <FileUploadZone accept=".pdf" onFilesSelected={handleMainSelected} label="Drop your main PDF here" />}
      {stage === "upload-insert" && <FileUploadZone accept=".pdf" onFilesSelected={handleInsertSelected} label="Now drop the PDF to insert" />}
      {stage === "options" && (
        <div className="space-y-4 py-6 max-w-sm mx-auto">
          <div><Label>Insert after page number</Label><Input type="number" min={0} value={afterPage} onChange={e => setAfterPage(e.target.value)} className="mt-1" /></div>
          <p className="text-xs text-muted-foreground">Use 0 to insert at the beginning</p>
          <Button onClick={handleProcess} size="lg" className="w-full">Insert Pages</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Inserting pages..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`inserted_${mainFile?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default InsertPagePdf;
