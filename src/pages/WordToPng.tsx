import { useState } from "react";
import { Image } from "lucide-react";
import mammoth from "mammoth";
import { sanitizeDocumentHtml } from "@/lib/safeHtml";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";

const WordToPng = () => {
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

      const width = 800;
      const canvas = document.createElement("canvas");
      canvas.width = width * 2;
      canvas.height = 1200 * 2;
      const ctx = canvas.getContext("2d")!;
      ctx.scale(2, 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, 1200);

      // Render via SVG foreignObject
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="1200"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="font-family:Arial,sans-serif;line-height:1.6;padding:40px;color:#000">${html.replace(/&/g, '&amp;')}</div></foreignObject></svg>`;
      setProgress(60);

      const img = new window.Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => { ctx.drawImage(img, 0, 0); resolve(); };
        img.onerror = () => {
          // Fallback text render
          ctx.font = "16px Arial";
          ctx.fillStyle = "#000";
          const div = document.createElement("div");
          div.innerHTML = html;
          const text = div.innerText || div.textContent || "";
          text.split("\n").forEach((line, i) => ctx.fillText(line.substring(0, 80), 40, 60 + i * 24));
          resolve();
        };
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      });
      setProgress(80);

      const blob: Blob = await new Promise(r => canvas.toBlob(b => r(b!), "image/png"));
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
    <ToolPageLayout title="Word to PNG" description="Convert DOCX documents to PNG images" icon={Image} colorClass="bg-role-document">
      {stage === "upload" && <FileUploadZone accept=".docx" onFilesSelected={handleFiles} label="Drop your DOCX file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Converting to PNG..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName={fileName.replace(/\.docx$/i, ".png")} onReset={handleReset} />}
      <HowToUseSection steps={["Upload a DOCX file", "Wait for conversion", "Download the PNG image"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default WordToPng;
