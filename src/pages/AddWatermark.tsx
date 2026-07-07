import { useState } from "react";
import { Droplets } from "lucide-react";
import { PDFDocument, rgb, StandardFonts, degrees } from "pdf-lib";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { useToolRun } from "@/hooks/useToolRun";

type Stage = "upload" | "options" | "processing" | "done";

const AddWatermark = () => {
  const { run } = useToolRun("add-watermark");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("upload");
  const [text, setText] = useState("CONFIDENTIAL");
  const [opacity, setOpacity] = useState(30);
  const [fontSize, setFontSize] = useState(48);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Uint8Array | null>(null);

  const handleFileSelected = (files: File[]) => {
    if (files[0]) { setFile(files[0]); setStage("options"); }
  };

  const handleWatermark = async () => {
    if (!file || !text) return;
    setStage("processing");
    setProgress(10);

    const out = await run(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes);
      const font = await doc.embedFont(StandardFonts.HelveticaBold);
      const pages = doc.getPages();
      setProgress(30);

      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const { width, height } = page.getSize();
        const textWidth = font.widthOfTextAtSize(text, fontSize);
        page.drawText(text, {
          x: (width - textWidth) / 2,
          y: height / 2,
          size: fontSize,
          font,
          color: rgb(0.5, 0.5, 0.5),
          opacity: opacity / 100,
          rotate: degrees(-45),
        });
        setProgress(30 + Math.round(((i + 1) / pages.length) * 60));
      }

      return await doc.save();
    }, { bytesIn: file.size, errorToast: "Failed to add watermark" });

    if (out) {
      setResult(out);
      setProgress(100);
      setStage("done");
    } else {
      setStage("options");
    }
  };

  const handleReset = () => {
    setFile(null); setResult(null); setText("CONFIDENTIAL"); setStage("upload");
  };

  return (
    <ToolPageLayout title="Add Watermark" description="Stamp text or images on your PDFs" icon={Droplets} colorClass="bg-tool-watermark">
      {stage === "upload" && (
        <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />
      )}
      {stage === "options" && (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-5">
            <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
            <div className="space-y-2">
              <Label>Watermark text</Label>
              <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Enter watermark text" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between"><Label>Font size</Label><span className="text-sm text-muted-foreground">{fontSize}px</span></div>
              <Slider value={[fontSize]} onValueChange={(v) => setFontSize(v[0])} min={12} max={120} step={4} />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between"><Label>Opacity</Label><span className="text-sm text-muted-foreground">{opacity}%</span></div>
              <Slider value={[opacity]} onValueChange={(v) => setOpacity(v[0])} min={5} max={100} step={5} />
            </div>
          </div>
          <div className="flex justify-center">
            <Button onClick={handleWatermark} size="lg" disabled={!text}>Add Watermark</Button>
          </div>
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message="Adding watermark..." />}
      {stage === "done" && result && <DownloadResult fileData={result} fileName={`watermarked_${file?.name}`} onReset={handleReset} />}
    </ToolPageLayout>
  );
};

export default AddWatermark;
