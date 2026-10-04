import { useState } from "react";
import { Droplets } from "lucide-react";
import { PDFDocument, rgb, StandardFonts, degrees } from "pdf-lib";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { useToolRun } from "@/hooks/useToolRun";
import BatchModeTabs, { type BatchMode } from "@/components/tool/BatchModeTabs";
import { BatchRunner } from "@/components/tool/BatchRunner";

type Stage = "upload" | "options" | "processing" | "done";

interface WatermarkOpts { text: string; fontSize: number; opacity: number }

const stamp = async (bytes: Uint8Array, { text, fontSize, opacity }: WatermarkOpts, onPage?: (pct: number) => void) => {
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();
  pages.forEach((page, i) => {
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
    onPage?.((i + 1) / pages.length);
  });
  return await doc.save();
};

const AddWatermark = () => {
  const { run } = useToolRun("add-watermark");
  const [mode, setMode] = useState<BatchMode>("single");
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
      setProgress(30);
      return await stamp(bytes, { text, fontSize, opacity }, (p) => setProgress(30 + Math.round(p * 60)));
    }, { bytesIn: file.size, errorToast: "Failed to add watermark" });
    if (out) { setResult(out); setProgress(100); setStage("done"); } else { setStage("options"); }
  };

  const handleReset = () => {
    setFile(null); setResult(null); setText("CONFIDENTIAL"); setStage("upload");
  };

  const optionFields = (
    <>
      <div className="space-y-2">
        <Label htmlFor="wm-text">Watermark text</Label>
        <Input id="wm-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Enter watermark text" />
      </div>
      <div className="space-y-2">
        <div className="flex justify-between"><Label>Font size</Label><span className="text-sm text-muted-foreground">{fontSize}px</span></div>
        <Slider value={[fontSize]} onValueChange={(v) => setFontSize(v[0])} min={12} max={120} step={4} />
      </div>
      <div className="space-y-2">
        <div className="flex justify-between"><Label>Opacity</Label><span className="text-sm text-muted-foreground">{opacity}%</span></div>
        <Slider value={[opacity]} onValueChange={(v) => setOpacity(v[0])} min={5} max={100} step={5} />
      </div>
    </>
  );

  return (
    <ToolPageShell title="Add Watermark" description="Stamp text or images on your PDFs" icon={Droplets} colorClass="bg-role-document" specs={{ input: "PDF", output: "PDF", batch: "50 files" }}>
      {(stage === "upload" || mode === "batch") && <BatchModeTabs mode={mode} onChange={setMode} />}
      {mode === "batch" ? (
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6 space-y-5">{optionFields}</div>
          {text ? (
            <BatchRunner
              accept=".pdf,application/pdf"
              zipName="watermarked-pdfs"
              itemLabel="PDFs"
              label="Drop your PDFs here"
              sublabel="Set the watermark first | every file gets the same stamp"
              process={async (f) => ({ name: `watermarked_${f.name}`, data: await stamp(new Uint8Array(await f.arrayBuffer()), { text, fontSize, opacity }) })}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Enter watermark text to continue.</p>
          )}
        </div>
      ) : (
        <>
          {stage === "upload" && <FileUploadZone accept=".pdf" onFilesSelected={handleFileSelected} label="Drop your PDF file here" />}
          {stage === "options" && (
            <div className="space-y-6">
              <div className="rounded-xl border bg-card p-6 space-y-5">
                <p className="text-sm text-muted-foreground"><strong className="text-foreground">{file?.name}</strong></p>
                {optionFields}
              </div>
              <div className="flex justify-center">
                <Button onClick={handleWatermark} size="lg" disabled={!text}>Add Watermark</Button>
              </div>
            </div>
          )}
          {stage === "processing" && <ProcessingView progress={progress} message="Adding watermark..." />}
          {stage === "done" && result && <DownloadResult fileData={result} fileName={`watermarked_${file?.name}`} onReset={handleReset} />}
        </>
      )}
    </ToolPageShell>
  );
};

export default AddWatermark;
