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

const PdfThumbnailGenerator = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<{ name: string; data: Uint8Array }[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);

  const handleFileSelected = async (files: File[]) => {
    const f = files[0]; if (!f) return;
    setFile(f); setStage("processing"); setProgress(10);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
      const thumbs: { name: string; data: Uint8Array }[] = [];
      const urls: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: 0.5 });
        const canvas = document.createElement("canvas");
        canvas.width = vp.width; canvas.height = vp.height;
        await page.render({ canvasContext: canvas.getContext("2d")!, viewport: vp }).promise;
        const blob = await new Promise<Blob>(r => canvas.toBlob(b => r(b!), "image/jpeg", 0.8));
        thumbs.push({ name: `thumb_${i}.jpg`, data: new Uint8Array(await blob.arrayBuffer()) });
        urls.push(canvas.toDataURL("image/jpeg", 0.8));
        setProgress(10 + Math.round((i / doc.numPages) * 85));
      }
      setResults(thumbs);
      setPreviews(urls);
      setStage("done");
    } catch { toast.error("Failed to generate thumbnails."); setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setResults([]); setPreviews([]); setStage("upload"); };

  return (
    <ToolPageLayout title="PDF Thumbnail Generator" description="Generate thumbnail images from PDF pages" icon={Image} colorClass="bg-tool-pdf-jpg">
      {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" sublabel="We'll create thumbnails for each page" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Generating thumbnails..." />}
      {stage === "done" && (
        <div className="space-y-6">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {previews.map((url, i) => (
              <div key={i} className="rounded-lg border overflow-hidden bg-card">
                <img src={url} alt={`Page ${i + 1}`} className="w-full" />
                <p className="text-xs text-center text-muted-foreground py-1">Page {i + 1}</p>
              </div>
            ))}
          </div>
          <DownloadZipResult files={results} zipName={`thumbnails_${file?.name?.replace('.pdf', '')}.zip`} onReset={handleReset} />
        </div>
      )}
    </ToolPageLayout>
  );
};

export default PdfThumbnailGenerator;
