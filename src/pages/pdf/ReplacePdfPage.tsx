import { useState } from "react";
import { Replace } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Stage = "upload-main" | "upload-replacement" | "options" | "processing" | "done";

const ReplacePdfPage = () => {
  const [mainFile, setMainFile] = useState<File | null>(null);
  const [replFile, setReplFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload-main");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [pageNum, setPageNum] = useState("1");

  const handleMainSelected = (files: File[]) => { setMainFile(files[0]); setStage("upload-replacement"); };
  const handleReplSelected = (files: File[]) => { setReplFile(files[0]); setStage("options"); };

  const handleProcess = async () => {
    if (!mainFile || !replFile) return;
    setStage("processing"); setProgress(20);
    try {
      const mainBytes = new Uint8Array(await mainFile.arrayBuffer());
      const replBytes = new Uint8Array(await replFile.arrayBuffer());
      const mainDoc = await PDFDocument.load(mainBytes, { ignoreEncryption: true });
      const replDoc = await PDFDocument.load(replBytes, { ignoreEncryption: true });
      const pi = Math.min(Math.max(0, parseInt(pageNum) - 1), mainDoc.getPageCount() - 1);
      mainDoc.removePage(pi);
      const replPages = await mainDoc.copyPages(replDoc, replDoc.getPageIndices());
      replPages.forEach((p, i) => mainDoc.insertPage(pi + i, p));
      setProgress(80);
      setResult(await mainDoc.save());
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to replace page.");
      setStage("upload-main");
    }
  };

  const handleReset = () => { setMainFile(null); setReplFile(null); setResult(null); setStage("upload-main"); };

  return (
    <ToolPageLayout title="Replace PDF Page" description="Replace a page in your PDF with another PDF" icon={Replace} colorClass="bg-role-document">
      {stage === "upload-main" && <FileUploadZone accept=".pdf" onFilesSelected={handleMainSelected} label="Drop your main PDF here" />}
      {stage === "upload-replacement" && <FileUploadZone accept=".pdf" onFilesSelected={handleReplSelected} label="Now drop the replacement PDF" />}
      {stage === "options" && (
        <div className="space-y-4 py-6 max-w-sm mx-auto">
          <div><Label>Replace page number</Label><Input type="number" min={1} value={pageNum} onChange={e => setPageNum(e.target.value)} className="mt-1" /></div>
          <Button onClick={handleProcess} size="lg" className="w-full">Replace Page</Button>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Replacing page..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`replaced_${mainFile?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default ReplacePdfPage;
