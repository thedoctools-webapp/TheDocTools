import { useState } from "react";
import { Image } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadZipResult from "@/components/DownloadZipResult";
import { toast } from "sonner";

pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

type Stage = "upload" | "processing" | "done";

const PdfToPng = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<{ name: string; data: Uint8Array }[]>([]);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setStage("processing");
    setProgress(10);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
      const pngs: { name: string; data: Uint8Array }[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas");
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext("2d")!;
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), "image/png"));
        pngs.push({ name: `page_${i}.png`, data: new Uint8Array(await blob.arrayBuffer()) });
        setProgress(10 + Math.round((i / doc.numPages) * 85));
      }
      setResults(pngs);
      setProgress(100);
      setStage("done");
    } catch (err) {
      console.error(err);
      toast.error("Failed to convert PDF to PNG.");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setResults([]); setStage("upload"); };

  return (
    <ToolPageLayout title="PDF to PNG" description="Convert PDF pages to high-quality PNG images" icon={Image} colorClass="bg-tool-pdf-jpg">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="Each page will be converted to a PNG image" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting pages to PNG..." />}
      {stage === "done" && <DownloadZipResult files={results} zipName={`${file?.name?.replace('.pdf', '')}_png.zip`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default PdfToPng;
