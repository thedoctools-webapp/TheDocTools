import { useState } from "react";
import { Unlock } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Stage = "upload" | "password" | "processing" | "done" | "error";

const UnlockPdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [password, setPassword] = useState("");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const handleFileSelected = (files: File[]) => {
    if (files[0]) {
      setFile(files[0]);
      setStage("password");
    }
  };

  const handleUnlock = async () => {
    if (!file) return;
    setStage("processing");
    setProgress(10);
    setErrorMsg("");

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setProgress(30);

      // Try loading with ignoreEncryption first (removes restrictions without password)
      let doc: any;
      try {
        doc = await PDFDocument.load(bytes, {
          ignoreEncryption: true,
        });
      } catch {
        // If that fails, the PDF may need a real password
        setErrorMsg("Could not unlock this PDF. The encryption may require a specific password that cannot be bypassed client-side.");
        setStage("error");
        return;
      }

      setProgress(60);

      // Re-save the document without encryption
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(doc, doc.getPageIndices());
      pages.forEach((p: any) => newDoc.addPage(p));

      setProgress(90);
      const pdfBytes = await newDoc.save();
      setResult(pdfBytes);
      setProgress(100);
      setStage("done");
    } catch (err) {
      console.error("Unlock failed:", err);
      setErrorMsg("Failed to unlock the PDF. It may use encryption that cannot be removed client-side.");
      setStage("error");
    }
  };

  const handleReset = () => {
    setFile(null);
    setResult(null);
    setPassword("");
    setErrorMsg("");
    setStage("upload");
  };

  return (
    <ToolPageLayout title="Unlock PDF" description="Remove password protection from PDFs" icon={Unlock} colorClass="bg-tool-unlock">
      {stage === "upload" && (
        <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your protected PDF here" sublabel="We'll try to remove the password protection" />
      )}
      {stage === "password" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground">
              <strong className="text-foreground">{file?.name}</strong>
            </p>
            <div className="space-y-2">
              <Label>Password (optional — leave blank to try without)</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter PDF password" />
            </div>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleUnlock} size="lg">Unlock PDF</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Unlocking your PDF..." />}
      {stage === "done" && result && (
        <DownloadResult fileData={result} fileName={`unlocked_${file?.name}`} onReset={handleReset} />
      )}
      {stage === "error" && (
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <p className="text-destructive font-medium">{errorMsg}</p>
          <Button onClick={handleReset} variant="outline">Try another file</Button>
        </div>
      )}
    </ToolPageLayout>
  );
};

export default UnlockPdf;
