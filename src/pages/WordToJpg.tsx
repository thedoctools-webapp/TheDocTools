import { useState } from "react";
import { Image } from "lucide-react";
import mammoth from "mammoth";
import { DocumentTooLong, renderDocumentToCanvas } from "@/lib/documentPicture";
import { sanitizeDocumentHtml } from "@/lib/safeHtml";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const WordToJpg = () => {
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [fileName, setFileName] = useState("");

  const handleFiles = async (files: File[]) => {
    const f = files[0];
    setFileName(f.name);
    setStage("processing");
    setProgress(10);
    try {
      const arrayBuf = await f.arrayBuffer();
      const { value: rawHtml } = await mammoth.convertToHtml({ arrayBuffer: arrayBuf });
      // A Word file can carry script links; clean the HTML before it is shown or saved.
      const html = sanitizeDocumentHtml(rawHtml);
      setProgress(40);

      // One picture as tall as the document needs.
      const canvas = await renderDocumentToCanvas(html);
      setProgress(70);

      const blob: Blob = await new Promise(r => canvas.toBlob(b => r(b!), "image/jpeg", 0.9));
      setResultBlob(blob);
      setProgress(100);
      setStage("done");
    } catch (e) {
      toast.error(e instanceof DocumentTooLong ? e.message : "Conversion failed");
      setStage("upload");
    }
  };

  const handleReset = () => { setStage("upload"); setResultBlob(null); setProgress(0); };

  return (
    <ToolPageLayout title="Word to JPG" description="Convert DOCX documents to JPG images" icon={Image} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".docx" onFilesSelected={handleFiles} label="Drop your DOCX file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting to JPG..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName={fileName.replace(/\.docx$/i, ".jpg")} onReset={handleReset} />}
      <HowToUseSection steps={["Upload a DOCX file", "Wait for conversion", "Download the JPG image"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default WordToJpg;
