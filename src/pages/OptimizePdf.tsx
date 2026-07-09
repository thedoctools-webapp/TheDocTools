import { useState } from "react";
import { Zap } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import DownloadZipResult from "@/components/DownloadZipResult";
import { useToolRun } from "@/hooks/useToolRun";
import { runBatch } from "@/lib/batchProcess";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const OptimizePdf = () => {
  const { run } = useToolRun("optimize-pdf");
  const { check } = useDuplicateDetector();
  const [files, setFiles] = useState<File[]>([]);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("Optimizing your PDFs...");
  const [outputs, setOutputs] = useState<{ name: string; data: Uint8Array }[]>([]);
  const [originalTotal, setOriginalTotal] = useState(0);

  const handleFilesSelected = async (incoming: File[]) => {
    if (incoming.length === 0) return;
    await check(incoming);
    setFiles(incoming);
    const totalBytes = incoming.reduce((s, f) => s + f.size, 0);
    setOriginalTotal(totalBytes);
    setStage("processing");
    setProgress(0);

    const result = await run(async () => {
      return runBatch({
        files: incoming,
        onProgress: (pct, i, name) => {
          setProgress(pct);
          setMessage(`Optimizing ${i + 1} of ${incoming.length} · ${name}`);
        },
        process: async (f) => {
          const bytes = new Uint8Array(await f.arrayBuffer());
          const srcDoc = await PDFDocument.load(bytes);
          const newDoc = await PDFDocument.create();
          const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
          pages.forEach((p) => newDoc.addPage(p));
          const data = await newDoc.save({ useObjectStreams: true });
          return { name: `optimized_${f.name}`, data };
        },
      });
    }, { bytesIn: totalBytes, errorToast: "Failed to optimize PDFs" });

    if (!result) { setStage("upload"); return; }
    if (result.errors.length > 0) {
      toast.warning(`${result.errors.length} file${result.errors.length === 1 ? "" : "s"} failed`, {
        description: result.errors.map((e) => e.file.name).join(", "),
      });
    }
    if (result.outputs.length === 0) { setStage("upload"); return; }
    setOutputs(result.outputs);
    setStage("done");
  };

  const handleReset = () => { setFiles([]); setOutputs([]); setStage("upload"); setOriginalTotal(0); };

  const optimizedTotal = outputs.reduce((s, o) => s + o.data.length, 0);

  return (
    <ToolPageShell
      title="Optimize PDF"
      description="Optimize PDFs for fast web viewing"
      icon={Zap}
      colorClass="bg-role-document"
      specs={{ input: "PDF", output: "PDF", maxSize: "100 MB", batch: "20 files" }}
    >
      {stage === "upload" && (
        <FileUploadZone
          accept=".pdf"
          multiple
          maxFiles={20}
          onFilesSelected={handleFilesSelected}
          label="Drop your PDF files here"
          sublabel="Optimize for web and reduce file size"
        />
      )}
      {stage === "processing" && <ProcessingView progress={progress} message={message} />}
      {stage === "done" && outputs.length > 0 && (
        <div className="space-y-4">
          <div className="flex justify-center gap-6 text-center">
            <div>
              <p className="text-xs text-muted-foreground">Original</p>
              <p className="font-display text-lg font-semibold text-foreground">{(originalTotal / 1024).toFixed(0)} KB</p>
            </div>
            <div className="text-2xl text-muted-foreground">→</div>
            <div>
              <p className="text-xs text-muted-foreground">Optimized</p>
              <p className="font-display text-lg font-semibold text-primary">{(optimizedTotal / 1024).toFixed(0)} KB</p>
            </div>
          </div>
          {outputs.length === 1 ? (
            <DownloadResult fileData={outputs[0].data} fileName={outputs[0].name} onReset={handleReset} />
          ) : (
            <DownloadZipResult
              files={outputs}
              onReset={handleReset}
              toolName="Optimize PDF"
              inputNames={files.map((f) => f.name)}
            />
          )}
        </div>
      )}
    </ToolPageShell>
  );
};

export default OptimizePdf;
