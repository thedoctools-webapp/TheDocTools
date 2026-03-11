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

type Stage = "upload" | "processing" | "done";

const WordCompressor = () => {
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
    try {
      const arrayBuf = await f.arrayBuffer();
      const zip = await JSZip.loadAsync(arrayBuf);
      setProgress(30);

      // Compress images inside the DOCX
      const imageFiles = Object.keys(zip.files).filter(name =>
        /\.(png|jpg|jpeg|gif|bmp)$/i.test(name) && name.includes("media")
      );

      for (let i = 0; i < imageFiles.length; i++) {
        const imgData = await zip.files[imageFiles[i]].async("blob");
        // Re-compress via canvas
        const bitmap = await createImageBitmap(imgData);
        const canvas = document.createElement("canvas");
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const compressedBlob: Blob = await new Promise(r => canvas.toBlob(b => r(b!), "image/jpeg", 0.7));
        const newName = imageFiles[i].replace(/\.(png|gif|bmp)$/i, ".jpeg");
        zip.file(newName === imageFiles[i] ? imageFiles[i] : newName, compressedBlob);
        if (newName !== imageFiles[i]) zip.remove(imageFiles[i]);
        setProgress(30 + Math.round(((i + 1) / imageFiles.length) * 50));
      }

      setProgress(85);
      const compressedBlob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 9 } });
      setResultBlob(compressedBlob);
      setProgress(100);
      setStage("done");
    } catch {
      toast.error("Compression failed");
      setStage("upload");
    }
  };

  const handleReset = () => { setFile(null); setStage("upload"); setResultBlob(null); setProgress(0); setOriginalSize(0); };

  return (
    <ToolPageLayout title="Word Compressor" description="Reduce DOCX file size by compressing embedded images" icon={Minimize2} colorClass="bg-tool-word-compress">
      {stage === "upload" && <FileUploadZone accept=".docx" onFilesSelected={handleFiles} label="Drop your DOCX file here" />}
      {stage === "processing" && <ProcessingView progress={progress} message="Compressing document..." />}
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
      <HowToUseSection steps={["Upload a DOCX file", "Images are automatically compressed", "Download the smaller file"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default WordCompressor;
