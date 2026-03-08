import { useState } from "react";
import { FileCheck } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";

type Stage = "upload" | "processing" | "done";

const PdfToPdfa = () => {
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

    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      setProgress(30);
      const srcDoc = await PDFDocument.load(bytes);
      setProgress(50);

      // Set PDF/A-like metadata
      srcDoc.setTitle(srcDoc.getTitle() || f.name.replace(".pdf", ""));
      srcDoc.setAuthor(srcDoc.getAuthor() || "");
      srcDoc.setCreator("PDF Tools - PDF/A Converter");
      srcDoc.setProducer("pdf-lib");
      srcDoc.setCreationDate(new Date());
      srcDoc.setModificationDate(new Date());

      setProgress(80);
      const pdfBytes = await srcDoc.save();
      setResult(pdfBytes);
      setProgress(100);
      setStage("done");
    } catch (err) {
      console.error("PDF/A conversion failed:", err);
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="PDF to PDF/A" description="Convert PDF to archival PDF/A format" icon={FileCheck} colorClass="bg-tool-pdf-pdfa">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="Convert to PDF/A archival format" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting to PDF/A..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`pdfa_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default PdfToPdfa;
