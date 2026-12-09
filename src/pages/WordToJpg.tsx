import { useState } from "react";
import { Image } from "lucide-react";
import mammoth from "mammoth";
import { sanitizeDocumentHtml } from "@/lib/safeHtml";
import JSZip from "jszip";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const renderHtmlToCanvas = (html: string, width = 800): Promise<HTMLCanvasElement> => {
  return new Promise((resolve) => {
    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:fixed;left:-9999px;width:" + width + "px;border:none";
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument!;
    doc.open();
    doc.write(`<!DOCTYPE html><html><head><style>body{margin:40px;font-family:Arial,sans-serif;line-height:1.6;background:#fff;color:#000}img{max-width:100%}</style></head><body>${html}</body></html>`);
    doc.close();
    setTimeout(() => {
      const body = doc.body;
      const h = Math.max(body.scrollHeight, 600);
      const canvas = document.createElement("canvas");
      canvas.width = width * 2;
      canvas.height = h * 2;
      const ctx = canvas.getContext("2d")!;
      ctx.scale(2, 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, h);
      // Use SVG foreignObject to render HTML to canvas
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${h}"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="font-family:Arial,sans-serif;line-height:1.6;padding:40px;color:#000">${html.replace(/&/g, '&amp;')}</div></foreignObject></svg>`;
      const img = new window.Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0);
        document.body.removeChild(iframe);
        resolve(canvas);
      };
      img.onerror = () => {
        // Fallback: render text only
        ctx.font = "16px Arial";
        ctx.fillStyle = "#000";
        const text = body.innerText;
        const lines = text.split("\n");
        lines.forEach((line, i) => ctx.fillText(line, 40, 60 + i * 24));
        document.body.removeChild(iframe);
        resolve(canvas);
      };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    }, 200);
  });
};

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

      // Split by headings or create single image
      const canvas = await renderHtmlToCanvas(html);
      setProgress(70);

      const blob: Blob = await new Promise(r => canvas.toBlob(b => r(b!), "image/jpeg", 0.9));
      setResultBlob(blob);
      setProgress(100);
      setStage("done");
    } catch {
      toast.error("Conversion failed");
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
