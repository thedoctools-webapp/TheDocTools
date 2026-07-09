import { useState } from "react";
import { FileInput } from "lucide-react";
import { PDFDocument } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { useDuplicateDetector } from "@/hooks/useDuplicateDetector";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const PngToPdf = () => {
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);
  const { check } = useDuplicateDetector();

  const handleFilesSelected = async (files: File[]) => {
    if (!files.length) return;
    const dupes = await check(files);
    if (dupes.length) toast.warning(`${dupes.length} duplicate image(s) will be added twice: ${dupes.slice(0, 3).join(", ")}`);
    setStage("processing");
    setProgress(10);
    try {
      const doc = await PDFDocument.create();
      for (let i = 0; i < files.length; i++) {
        const bytes = new Uint8Array(await files[i].arrayBuffer());
        const isPng = files[i].type === "image/png";
        const img = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
        const page = doc.addPage([img.width, img.height]);
        page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        setProgress(10 + Math.round(((i + 1) / files.length) * 80));
      }
      setResult(await doc.save());
      setProgress(100);
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to create PDF from images.");
      setStage("upload");
    }
  };

  const handleReset = () => { setResult(null); setStage("upload"); };

  return (
    <ToolPageLayout title="PNG to PDF" description="Convert PNG images into a PDF document" icon={FileInput} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept="image/png,image/jpeg,.png,.jpg,.jpeg" multiple onFilesSelected={handleFilesSelected} label="Drop your PNG images here" sublabel="Multiple images will create a multi-page PDF" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Creating PDF..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName="images_to_pdf.pdf" onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default PngToPdf;
