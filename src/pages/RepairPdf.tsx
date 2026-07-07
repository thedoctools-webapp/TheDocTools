import { useState } from "react";
import { Wrench } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "processing" | "done";

const RepairPdf = () => {
  const { run } = useToolRun("repair-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setStage("processing");
    setProgress(10);

    const out = await run(async () => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      setProgress(30);
      const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      setProgress(50);
      const newDoc = await PDFDocument.create();
      const pages = await newDoc.copyPages(srcDoc, srcDoc.getPageIndices());
      pages.forEach((p) => newDoc.addPage(p));
      setProgress(80);
      return await newDoc.save();
    }, { bytesIn: f.size, errorToast: "Could not repair this PDF" });

    if (out) {
      setResult(out);
      setProgress(100);
      setStage("done");
    } else {
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Repair PDF" description="Fix broken or corrupted PDF files" icon={Wrench} colorClass="bg-tool-repair">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="We'll try to repair and rebuild it" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Repairing your PDF..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`repaired_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default RepairPdf;
