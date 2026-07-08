import { useState } from "react";
import { Layers } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "processing" | "done";

const FlattenPdf = () => {
  const { run } = useToolRun("flatten-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f); setStage("processing"); setProgress(10);
    const out = await run(async () => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      setProgress(30);
      const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach((p) => newDoc.addPage(p));
      setProgress(70);
      try { newDoc.getForm().flatten(); } catch { /* no form */ }
      setProgress(90);
      return await newDoc.save();
    }, { bytesIn: f.size, errorToast: "Failed to flatten PDF" });
    if (out) { setResult(out); setProgress(100); setStage("done"); }
    else { setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Flatten PDF" description="Flatten form fields and annotations" icon={Layers} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF to flatten" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Flattening PDF..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`flattened_${file?.name}`} onReset={handleReset} />}
      <FAQSection toolName="Flatten PDF" />
      <RelatedToolsGrid currentToolHref="/flatten-pdf" />
    </ToolPageLayout>
  );
};

export default FlattenPdf;
