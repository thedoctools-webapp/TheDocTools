import { useState } from "react";
import { Images } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import JSZip from "jszip";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { useToolRun } from "@/hooks/useToolRun";

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

type Stage = "upload" | "processing" | "done";

const ExtractImagesPdf = () => {
  const { run } = useToolRun("extract-images-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f); setStage("processing"); setProgress(10);
    const out = await run(async () => {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      setProgress(20);
      const zip = new JSZip();
      const total = pdf.numPages;
      for (let i = 1; i <= total; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d")!;
        await page.render({ canvasContext: ctx, viewport }).promise;
        const dataUrl = canvas.toDataURL("image/png");
        const base64 = dataUrl.split(",")[1];
        zip.file(`page_${i}.png`, base64, { base64: true });
        setProgress(20 + Math.round((i / total) * 70));
      }
      return await zip.generateAsync({ type: "blob" });
    }, { bytesIn: f.size, errorToast: "Failed to extract images from PDF" });
    if (out) { setResultBlob(out); setProgress(100); setStage("done"); }
    else { setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResultBlob(null); setStage("upload"); };

  return (
    <ToolPageLayout title="Extract Images" description="Pull all images out of a PDF file" icon={Images} colorClass="bg-tool-extract-images">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF to extract images" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Extracting images from PDF..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName={`images_${file?.name?.replace(".pdf", "")}.zip`} onReset={handleReset} />}
      <FAQSection toolName="Extract Images from PDF" />
      <RelatedToolsGrid currentToolHref="/extract-images-pdf" />
    </ToolPageLayout>
  );
};

export default ExtractImagesPdf;
