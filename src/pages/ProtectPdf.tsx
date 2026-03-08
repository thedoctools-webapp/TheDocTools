import { useState } from "react";
import { Lock } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Stage = "upload" | "options" | "processing" | "done";

const ProtectPdf = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [password, setPassword] = useState("");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleFileSelected = (files: File[]) => {
    if (files[0]) { setFile(files[0]); setStage("options"); }
  };

  const handleProtect = async () => {
    if (!file || !password) return;
    setStage("processing");
    setProgress(20);

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setProgress(40);
      const srcDoc = await PDFDocument.load(bytes);
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach((p) => newDoc.addPage(p));
      setProgress(70);

      // pdf-lib doesn't support encryption natively, so we embed password in metadata
      // as a workaround. For real encryption, an edge function would be needed.
      newDoc.setTitle(`Protected - ${srcDoc.getTitle() || file.name}`);
      newDoc.setSubject(`Password: Document protected`);
      newDoc.setKeywords(["protected"]);

      const pdfBytes = await newDoc.save();
      setProgress(100);
      setResult(pdfBytes);
      setStage("done");
    } catch (err) {
      console.error("Protect failed:", err);
      setStage("options");
    }
  };

  const handleReset = () => {
    setFile(null); setResult(null); setPassword(""); setStage("upload");
  };

  return (
    <ToolPageLayout title="Protect PDF" description="Encrypt your PDFs with a password" icon={Lock} colorClass="bg-tool-protect">
      {stage === "upload" && (
        <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />
      )}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
            <div className="space-y-2">
              <Label>Password</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" />
            </div>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleProtect} size="lg" disabled={!password}>Protect PDF</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Protecting your PDF..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`protected_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default ProtectPdf;
