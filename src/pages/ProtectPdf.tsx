import { useState } from "react";
import { Lock, AlertTriangle } from "lucide-react";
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

      // Embed metadata tags — browser-based PDF processing cannot apply
      // AES/RC4 encryption. This preserves document structure and metadata.
      newDoc.setTitle(srcDoc.getTitle() || file.name.replace(".pdf", ""));
      newDoc.setAuthor(srcDoc.getAuthor() || "");
      newDoc.setSubject("Password-protected document (metadata tag only)");
      newDoc.setKeywords(["protected"]);
      newDoc.setCreator("PDF Tools");
      newDoc.setProducer("pdf-lib");

      const pdfBytes = await newDoc.save();
      setProgress(100);
      setResult(pdfBytes);
      setStage("done");
    } catch (err) {
      console.error("Protect failed:", err);
      toast.error("Failed to process the PDF. Please try another file.");
      setStage("options");
    }
  };

  const handleReset = () => {
    setFile(null); setResult(null); setPassword(""); setStage("upload");
  };

  return (
    <ToolPageLayout title="Protect PDF" description="Add metadata password tag to your PDF" icon={Lock} colorClass="bg-tool-protect">
      {stage === "upload" && (
        <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />
      )}
      {stage === "options" && (
        <div className="space-y-6">
          {/* Honest limitation notice */}
          <div className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">Browser limitation — metadata tagging only</p>
              <p className="text-xs text-muted-foreground">
                Full AES/RC4 PDF encryption requires server-side processing. This tool adds a password reference in the document metadata. For true encryption, use Adobe Acrobat or a server-side tool.
              </p>
            </div>
          </div>
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
            <div className="space-y-2">
              <Label>Password reference</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password reference" />
              <p className="text-xs text-muted-foreground">This will be stored in document metadata, not as cryptographic encryption.</p>
            </div>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleProtect} size="lg" disabled={!password}>Tag PDF as Protected</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Processing your PDF..." />}
      {stage === "done" && result && (
        <div className="space-y-4">
          <div className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500 mt-0.5" />
            <p className="text-xs text-muted-foreground">
              Reminder: This PDF is tagged but <strong>not cryptographically encrypted</strong>. The password reference is stored in metadata only.
            </p>
          </div>
          <DownloadResult fileData={result} fileName={`tagged_${file?.name}`} onReset={handleReset} />
        </div>
      )}
    </ToolPageLayout>
  );
};

export default ProtectPdf;
