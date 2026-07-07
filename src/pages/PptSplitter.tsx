import { useState } from "react";
import { Scissors } from "lucide-react";
import JSZip from "jszip";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "processing" | "done";

const PptSplitter = () => {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);

  const handleFiles = async (files: File[]) => {
    const f = files[0];
    setFile(f);
    setStage("processing");
    setProgress(10);
    try {
      const arrayBuf = await f.arrayBuffer();
      const zip = await JSZip.loadAsync(arrayBuf);
      setProgress(30);

      // Find all slides
      const slideFiles = Object.keys(zip.files)
        .filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name))
        .sort((a, b) => {
          const numA = parseInt(a.match(/\d+/)![0]);
          const numB = parseInt(b.match(/\d+/)![0]);
          return numA - numB;
        });

      if (slideFiles.length <= 1) {
        toast.info("Presentation has only one slide, nothing to split");
        setStage("upload");
        return;
      }

      // Extract each slide's XML content as individual files
      const outputZip = new JSZip();
      const baseName = f.name.replace(/\.pptx$/i, "");

      for (let i = 0; i < slideFiles.length; i++) {
        const slideXml = await zip.files[slideFiles[i]].async("string");

        // Create a simple HTML representation of the slide
        // Extract text content from slide XML
        const textMatches = slideXml.match(/<a:t>(.*?)<\/a:t>/g) || [];
        const texts = textMatches.map(m => m.replace(/<\/?a:t>/g, ""));
        const slideHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Slide ${i + 1}</title><style>body{font-family:Arial,sans-serif;padding:40px;background:#fff}.slide{border:1px solid #ddd;padding:60px;min-height:400px;max-width:800px;margin:0 auto;border-radius:8px;background:#fafafa}h1{color:#333;margin-bottom:20px}p{color:#666;line-height:1.8}</style></head><body><div class="slide"><h1>Slide ${i + 1}</h1>${texts.map(t => `<p>${t}</p>`).join("")}</div></body></html>`;

        outputZip.file(`${baseName}_slide_${i + 1}.html`, slideHtml);
        setProgress(30 + Math.round(((i + 1) / slideFiles.length) * 60));
      }

      const result = await outputZip.generateAsync({ type: "blob" });
      setResultBlob(result);
      setProgress(100);
      setStage("done");
      toast.success(`Split into ${slideFiles.length} slides`);
    } catch {
      toast.error("Splitting failed");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setStage("upload"); setResultBlob(null); setProgress(0); };

  return (
    <ToolPageLayout title="PPT Splitter" description="Split PowerPoint presentations into individual slides" icon={Scissors} colorClass="bg-tool-ppt-split">
      {stage === "upload" && <FileUploadZone accept=".pptx" onFilesSelected={handleFiles} label="Drop your PPTX file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Splitting presentation..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName={file?.name.replace(/\.pptx$/i, "_split.zip") || "split.zip"} onReset={handleReset} />}
      <HowToUseSection steps={["Upload a PPTX file", "Slides are split automatically", "Download the ZIP with individual slides"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default PptSplitter;
