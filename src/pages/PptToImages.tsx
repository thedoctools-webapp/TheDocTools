import { useState } from "react";
import { Image } from "lucide-react";
import JSZip from "jszip";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResultFile from "@/components/DownloadResultFile";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "options" | "processing" | "done";

const PptToImages = () => {
  const { run } = useToolRun("ppt-to-images");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [format, setFormat] = useState("jpg");

  const handleProcess = async () => {
    if (!file) return;
    setStage("processing"); setProgress(10);
    const out = await run(async () => {
      const arrayBuf = await file.arrayBuffer();
      const zip = await JSZip.loadAsync(arrayBuf);
      setProgress(30);

      const outputZip = new JSZip();
      const mediaFiles = Object.keys(zip.files).filter(name =>
        name.startsWith("ppt/media/") && /\.(png|jpg|jpeg|gif|emf|wmf)$/i.test(name)
      );

      if (mediaFiles.length > 0) {
        for (let i = 0; i < mediaFiles.length; i++) {
          const data = await zip.files[mediaFiles[i]].async("blob");
          const ext = format === "png" ? "png" : "jpg";

          try {
            const bitmap = await createImageBitmap(data);
            const canvas = document.createElement("canvas");
            canvas.width = bitmap.width;
            canvas.height = bitmap.height;
            const ctx = canvas.getContext("2d")!;
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(bitmap, 0, 0);
            const blob: Blob = await new Promise(r => canvas.toBlob(b => r(b!), format === "png" ? "image/png" : "image/jpeg", 0.9));
            outputZip.file(`slide_image_${i + 1}.${ext}`, blob);
          } catch {
            outputZip.file(`slide_image_${i + 1}.${mediaFiles[i].split('.').pop()}`, data);
          }
          setProgress(30 + Math.round(((i + 1) / mediaFiles.length) * 60));
        }
      }

      if (zip.files["docProps/thumbnail.jpeg"]) {
        const thumb = await zip.files["docProps/thumbnail.jpeg"].async("blob");
        outputZip.file("thumbnail.jpg", thumb);
      }

      if (Object.keys(outputZip.files).length === 0) {
        throw new Error("No extractable images found in presentation");
      }

      const result = await outputZip.generateAsync({ type: "blob" });
      setProgress(100);
      return { blob: result, count: Object.keys(outputZip.files).length };
    }, { bytesIn: file.size, errorToast: "Extraction failed" });

    if (out) {
      setResultBlob(out.blob);
      setStage("done");
      toast.success(`Extracted ${out.count} images`);
    } else {
      setStage("options");
    }
  };

  const handleReset = () => { setFile(null); setStage("upload"); setResultBlob(null); setProgress(0); };

  return (
    <ToolPageLayout title="PPT to Images" description="Extract images from PowerPoint presentations" icon={Image} colorClass="bg-tool-ppt-images">
      {stage === "upload" && <FileUploadZone accept=".pptx" onFilesSelected={f => { setFile(f[0]); setStage("options"); }} label="Drop your PPTX file here" />}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-4">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
            <div className="space-y-2">
              <Label>Output format</Label>
              <Select value={format} onValueChange={setFormat}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="jpg">JPG</SelectItem>
                  <SelectItem value="png">PNG</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-center"><Button onClick={handleProcess} size="lg">Extract Images</Button></div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Extracting images..." />}
      {stage === "done" && resultBlob && <DownloadResultFile blob={resultBlob} fileName={file?.name.replace(/\.pptx$/i, "_images.zip") || "images.zip"} onReset={handleReset} />}
      <HowToUseSection steps={["Upload a PPTX file", "Choose output image format", "Click Extract Images", "Download the ZIP with all images"]} />
      <FAQSection />
    </ToolPageLayout>
  );
};

export default PptToImages;
