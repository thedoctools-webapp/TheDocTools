import { useState } from "react";
import { Layers } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import DownloadZipResult from "@/components/DownloadZipResult";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { useToolRun } from "@/hooks/useToolRun";
import { runBatch } from "@/lib/batchProcess";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const FlattenPdf = () => {
  const { run } = useToolRun("flatten-pdf");
  const { check } = useDuplicateDetector();
  const [files, setFiles] = useState<File[]>([]);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("Flattening PDF...");
  const [outputs, setOutputs] = useState<{ name: string; data: Uint8Array }[]>([]);

  const handleFilesSelected = async (incoming: File[]) => {
    if (incoming.length === 0) return;
    await check(incoming);
    setFiles(incoming);
    setStage("processing");
    setProgress(0);

    const totalBytes = incoming.reduce((s, f) => s + f.size, 0);
    const result = await run(async () => {
      return runBatch({
        files: incoming,
        onProgress: (pct, i, name) => {
          setProgress(pct);
          setMessage(`Flattening ${i + 1} of ${incoming.length} · ${name}`);
        },
        process: async (f) => {
          const bytes = new Uint8Array(await f.arrayBuffer());
          const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
          const newDoc = await PDFDocument.create();
          const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
          pages.forEach((p) => newDoc.addPage(p));
          try { newDoc.getForm().flatten(); } catch { /* no form */ }
          const data = await newDoc.save();
          return { name: `flattened_${f.name}`, data };
        },
      });
    }, { bytesIn: totalBytes, errorToast: "Failed to flatten PDFs" });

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

  const handleReset = () => { setFiles([]); setOutputs([]); setStage("upload"); setProgress(0); };

  return (
    <ToolPageShell
      title="Flatten PDF"
      description="Flatten form fields and annotations"
      icon={Layers}
      colorClass="bg-role-document"
      specs={{ input: "PDF", output: "PDF", maxSize: "100 MB", batch: "20 files" }}
    >
      {stage === "upload" && (
        <FileUploadZone
          accept=".pdf"
          multiple
          maxFiles={20}
          onFilesSelected={handleFilesSelected}
          label="Drop your PDFs to flatten"
        />
      )}
      {stage === "processing" && <ProcessingView progress={progress} message={message} />}
      {stage === "done" && outputs.length === 1 && (
        <DownloadResult fileData={outputs[0].data} fileName={outputs[0].name} onReset={handleReset} />
      )}
      {stage === "done" && outputs.length > 1 && (
        <DownloadZipResult
          files={outputs}
          onReset={handleReset}
          toolName="Flatten PDF"
          inputNames={files.map((f) => f.name)}
        />
      )}
      <FAQSection toolName="Flatten PDF" />
      <RelatedToolsGrid currentToolHref="/flatten-pdf" />
    </ToolPageShell>
  );
};

export default FlattenPdf;
