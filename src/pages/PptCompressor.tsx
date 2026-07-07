import { useState } from "react";
import { Minimize2 } from "lucide-react";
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

const PptCompressor = () => {
  const { run } = useToolRun("ppt-compressor");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [originalSize, setOriginalSize] = useState(0);

  const handleFiles = async (files: File[]) => {
    const f = files[0];
    setFile(f);
    setOriginalSize(f.size);
    setStage("processing");
    setProgress(10);

    const out = await run(async () => {
      const arrayBuf = await f.arrayBuffer();
      const zip = await JSZip.loadAsync(arrayBuf);
      setProgress(30);

      const mediaFiles = Object.keys(zip.files).filter(name =>
        name.startsWith("ppt/media/") && /\.(png|jpg|jpeg|gif|bmp)$/i.test(name)
      );

      for (let i = 0; i < mediaFiles.length; i++) {
        try {
          const imgData = await zip.files[mediaFiles[i]].async("blob");
          const bitmap = await createImageBitmap(imgData);
          const canvas = document.createElement("canvas");
          const maxDim = 1024;
          const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
          canvas.width = Math.round(bitmap.width * scale);
          canvas.height = Math.round(bitmap.height * scale);
          const ctx = canvas.getContext("2d")!;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          const compressedBlob: Blob = await new Promise(r => canvas.toBlob(b => r(b!), "image/jpeg", 0.65));
          const newName = mediaFiles[i].replace(/\.(png|gif|bmp)$/i, ".jpeg");
          zip.file(newName === mediaFiles[i] ? mediaFiles[i] : newName, compressedBlob);
          if (newName !== mediaFiles[i]) zip.remove(mediaFiles[i]);
        } catch { /* skip non-renderable images */ }
        setProgress(30 + Math.round(((i + 1) / mediaFiles.length) * 50));
      }

      setProgress(85);
      const compressedBlob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 9 } });
      setProgress(100);
      return compressedBlob;
    }, { bytesIn: f.size, errorToast: "Compression failed" });

    if (out) { setResultBlob(out); setStage("done"); } else { setStage("upload"); }
  };

  const handleReset = () => { setFile(null); setStage("upload"); setResultBlob(null); setProgress(0); setOriginalSize(0); };

  return (
    <ToolPageLayout title="PPT Compressor" description="Reduce PPTX file size by compressing embedded images" icon={Minimize2} colorClass="bg-tool-ppt-compress">
      {stage === "upload" && <FileUploadZone accept=".pptx" onFilesSelected={handleFiles} label="Drop your PPTX file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Compressing presentation..." />}
      {stage === "done" && resultBlob && (
        <div className="space-y-4">
          <div className="flex justify-center gap-6 text-center">
            <div><p className="text-xs text-muted-foreground">Original</p><p className="font-display text-lg font-semibold text-foreground">{(originalSize / 1024).toFixed(0)} KB</p></div>
            <div className="text-2xl text-muted-foreground">→</div>
            <div><p className="text-xs text-muted-foreground">Compressed</p><p className="font-display text-lg font-semibold text-primary">{(resultBlob.size / 1024).toFixed(0)} KB</p></div>
            <div><p className="text-xs text-muted-foreground">Saved</p><p className="font-display text-lg font-semibold text-destructive">{Math.max(0, ((1 - resultBlob.size / originalSize) * 100)).toFixed(0)}%</p></div>
          </div>
          <DownloadResultFile blob={resultBlob} fileName={`compressed_${file?.name}`} onReset={handleReset} />
        </div>
      )}
      <HowToUseSection steps={["Upload a PPTX file", "Images are automatically compressed", "Download the smaller file"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default PptCompressor;
