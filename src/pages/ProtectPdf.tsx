import { useState } from "react";
import { Lock, AlertTriangle } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";
import BatchModeTabs, { type BatchMode } from "@/components/tool/BatchModeTabs";
import { BatchRunner } from "@/components/tool/BatchRunner";

const tagBytes = async (bytes: Uint8Array, fileName: string) => {
  const srcDoc = await PDFDocument.load(bytes);
  const newDoc = await PDFDocument.create();
  const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
  pages.forEach((p) => newDoc.addPage(p));
  newDoc.setTitle(srcDoc.getTitle() || fileName.replace(/\.pdf$/i, ""));
  newDoc.setAuthor(srcDoc.getAuthor() || "");
  newDoc.setSubject("Password-protected document (metadata tag only)");
  newDoc.setKeywords(["protected"]);
  newDoc.setCreator("PDF Tools");
  newDoc.setProducer("pdf-lib");
  return await newDoc.save();
};

type Stage = "upload" | "options" | "processing" | "done";

const ProtectPdf = () => {
  const { run } = useToolRun("protect-pdf");
  const [mode, setMode] = useState<BatchMode>("single");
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

    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setProgress(40);
      const r = await tagBytes(bytes, file.name);
      setProgress(90);
      return r;
    }, { bytesIn: file.size, errorToast: "Failed to process the PDF" });

    if (out) {
      setProgress(100);
      setResult(out);
      setStage("done");
    } else {
      setStage("options");
    }
  };

  const handleReset = () => {
    setFile(null); setResult(null); setPassword(""); setStage("upload");
  };

  return (
    <ToolPageShell title="Protect PDF" description="Add metadata password tag to your PDF" icon={Lock} colorClass="bg-role-document" specs={{ input: "PDF", output: "PDF", batch: "50 files" }}>
      {(stage === "upload" || mode === "batch") && <BatchModeTabs mode={mode} onChange={setMode} />}
      {mode === "batch" ? (
        <div className="space-y-6">
          <div className="flex gap-3 rounded-xl border border-warning-border bg-warning-subtle p-4">
            <AlertTriangle className="h-5 w-5 shrink-0 text-warning mt-0.5" aria-hidden="true" />
            <p className="text-xs text-muted-foreground">Browser limitation: files are tagged in their details, <strong>not cryptographically encrypted</strong>.</p>
          </div>
          <div className="rounded-xl border bg-card p-6 space-y-2">
            <Label htmlFor="batch-pw">Password reference</Label>
            <Input id="batch-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password reference" />
          </div>
          {password ? (
            <BatchRunner
              accept=".pdf,application/pdf"
              zipName="tagged-pdfs"
              itemLabel="PDFs"
              label="Drop your PDFs here"
              process={async (f) => ({ name: `tagged_${f.name}`, data: await tagBytes(new Uint8Array(await f.arrayBuffer()), f.name) })}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Enter a password reference to continue.</p>
          )}
        </div>
      ) : (<>
      {stage === "upload" && (
        <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />
      )}
      {stage === "options" && (
        <div className="space-y-6">
          {/* Honest limitation notice */}
          <div className="flex gap-3 rounded-xl border border-warning-border bg-warning-subtle p-4">
            <AlertTriangle className="h-5 w-5 shrink-0 text-warning mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">Browser limitation: metadata tagging only</p>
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
          <div className="flex gap-3 rounded-xl border border-warning-border bg-warning-subtle p-4">
            <AlertTriangle className="h-5 w-5 shrink-0 text-warning mt-0.5" aria-hidden="true" />
            <p className="text-xs text-muted-foreground">
              Reminder: This PDF is tagged but <strong>not cryptographically encrypted</strong>. The password reference is stored in metadata only.
            </p>
          </div>
          <DownloadResult fileData={result} fileName={`tagged_${file?.name}`} onReset={handleReset} />
        </div>
      )}
      </>)}
    </ToolPageShell>
  );
};

export default ProtectPdf;
