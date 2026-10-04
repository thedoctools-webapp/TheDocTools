import { useState } from "react";
import { Unlock } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToolRun } from "@/hooks/useToolRun";
import BatchModeTabs, { type BatchMode } from "@/components/tool/BatchModeTabs";
import { BatchRunner } from "@/components/tool/BatchRunner";

const unlockBytes = async (bytes: Uint8Array) => {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  } catch {
    throw new Error("Could not unlock this PDF. The encryption may require a specific password that cannot be bypassed client-side.");
  }
  const newDoc = await PDFDocument.create();
  const pages = await newDoc.copyPages(doc, doc.getPageIndices());
  pages.forEach((p) => newDoc.addPage(p));
  return await newDoc.save();
};

type Stage = "upload" | "password" | "processing" | "done" | "error";

const UnlockPdf = () => {
  const { run } = useToolRun("unlock-pdf");
  const [mode, setMode] = useState<BatchMode>("single");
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

    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setProgress(30);

      const r = await unlockBytes(bytes);
      setProgress(90);
      return r;
    }, { bytesIn: file.size, errorToast: "Failed to unlock the PDF" });

    if (out) {
      setResult(out);
      setProgress(100);
      setStage("done");
    } else {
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
    <ToolPageShell title="Unlock PDF" description="Remove password protection from PDFs" icon={Unlock} colorClass="bg-role-document" specs={{ input: "PDF", output: "PDF", batch: "50 files" }}>
      {(stage === "upload" || mode === "batch") && <BatchModeTabs mode={mode} onChange={setMode} />}
      {mode === "batch" ? (
        <BatchRunner
          accept=".pdf,application/pdf"
          zipName="unlocked-pdfs"
          itemLabel="PDFs"
          label="Drop your protected PDFs here"
          sublabel="Files that need a password you don't have will be marked as failed"
          process={async (f) => ({ name: `unlocked_${f.name}`, data: await unlockBytes(new Uint8Array(await f.arrayBuffer())) })}
        />
      ) : (<>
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
      </>)}
    </ToolPageShell>
  );
};

export default UnlockPdf;
