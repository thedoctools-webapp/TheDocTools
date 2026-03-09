import { useState } from "react";
import { FileCheck, Info } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { toast } from "sonner";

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

      // Set PDF/A-like metadata (best-effort preparation)
      // Note: True PDF/A compliance requires XMP metadata streams, embedded fonts,
      // color profiles (ICC), and no encryption — all of which require server-side tooling.
      srcDoc.setTitle(srcDoc.getTitle() || f.name.replace(".pdf", ""));
      srcDoc.setAuthor(srcDoc.getAuthor() || "");
      srcDoc.setCreator("PDF Tools - PDF/A Preparation");
      srcDoc.setProducer("pdf-lib");
      srcDoc.setCreationDate(srcDoc.getCreationDate() || new Date());
      srcDoc.setModificationDate(new Date());

      setProgress(80);
      const pdfBytes = await srcDoc.save({ useObjectStreams: false }); // PDF/A prefers no object streams
      setResult(pdfBytes);
      setProgress(100);
      setStage("done");
    } catch (err) {
      console.error("PDF/A conversion failed:", err);
      toast.error("Failed to process this PDF. Please try another file.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="PDF to PDF/A" description="Prepare PDF for long-term archival" icon={FileCheck} colorClass="bg-tool-pdf-pdfa">
      {stage === "upload" && (
        <div className="space-y-4">
          <div className="flex gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 p-4">
            <Info className="h-5 w-5 shrink-0 text-blue-500 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">Best-effort PDF/A preparation</p>
              <p className="text-xs text-muted-foreground">
                This tool sets archival metadata and disables object streams for compatibility.
                Full PDF/A certification (ISO 19005) requires embedded fonts, ICC color profiles, and XMP metadata streams — which require server-side processing. Output will not pass a strict PDF/A validator.
              </p>
            </div>
          </div>
          <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="Prepare for archival with PDF/A metadata" />
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Preparing PDF/A metadata..." />}
      {stage === "done" && result && (
        <DownloadResult fileData={result} fileName={`pdfa_${file?.name}`} onReset={handleReset} />
      )}
    </ToolPageLayout>
  );
};

export default PdfToPdfa;
