import { useState, useCallback, useRef, useEffect } from "react";
import { Download, RotateCw, LucideIcon, Undo2, Redo2 } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import ImageCompare from "@/components/ImageCompare";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useToolRun } from "@/hooks/useToolRun";
import { toast } from "sonner";

export interface EditControl {
  label: string;
  key: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
}

interface ImageEditToolProps {
  title: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  href: string;
  controls: EditControl[];
  processImage: (ctx: CanvasRenderingContext2D, img: HTMLImageElement, canvas: HTMLCanvasElement, values: Record<string, number>) => void;
}

const ImageEditTool = ({ title, description, icon, colorClass, href, controls, processImage }: ImageEditToolProps) => {
  const toolName = href.replace(/^\//, "") || "image-edit";
  const { run } = useToolRun(toolName);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, number>>(() => {
    const v: Record<string, number> = {};
    controls.forEach((c) => (v[c.key] = c.defaultValue));
    return v;
  });
  const [processing, setProcessing] = useState(false);
  const [showCompare, setShowCompare] = useState(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [outputFormat, setOutputFormat] = useState<"png" | "jpeg" | "webp">("png");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [imgReady, setImgReady] = useState(0);

  // Undo/Redo
  const [history, setHistory] = useState<Record<string, number>[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const pushHistory = useCallback((vals: Record<string, number>) => {
    setHistory(prev => [...prev.slice(0, historyIndex + 1), vals].slice(-10));
    setHistoryIndex(prev => Math.min(prev + 1, 9));
  }, [historyIndex]);

  const undo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
      setValues(history[historyIndex - 1]);
    }
  };
  const redo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1);
      setValues(history[historyIndex + 1]);
    }
  };

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    setFile(f);
    setPreviewUrl(url);
    const img = new window.Image();
    img.onload = () => { imgRef.current = img; setImgReady((n) => n + 1); };
    img.src = url;
    const defaultVals: Record<string, number> = {};
    controls.forEach((c) => (defaultVals[c.key] = c.defaultValue));
    setHistory([defaultVals]);
    setHistoryIndex(0);
  }, [controls]);

  // Live preview
  useEffect(() => {
    if (!imgRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const img = imgRef.current;
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    processImage(ctx, img, canvas, values);
    // Update result URL for comparison
    canvas.toBlob((blob) => {
      if (blob) {
        if (resultUrl) URL.revokeObjectURL(resultUrl);
        setResultUrl(URL.createObjectURL(blob));
      }
    });
    // resultUrl intentionally omitted: including it would create a new object URL on every revoke and thrash memory.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, file, processImage, imgReady]);

  const updateValue = (key: string, val: number) => {
    const newValues = { ...values, [key]: val };
    setValues(newValues);
  };

  const commitValue = () => {
    pushHistory(values);
  };

  const handleDownload = async () => {
    if (!canvasRef.current || !file || !imgRef.current) { toast.error("The image is still loading. Try again in a moment."); return; }
    setProcessing(true);
    await run(async () => {
      const mime = `image/${outputFormat}`;
      const quality = outputFormat === "png" ? undefined : 0.92;
      const blob: Blob = await new Promise((resolve, reject) => {
        canvasRef.current!.toBlob((b) => b ? resolve(b) : reject(new Error("Failed to export image")), mime, quality);
      });
      const ext = outputFormat === "jpeg" ? "jpg" : outputFormat;
      saveAs(blob, file.name.replace(/\.[^.]+$/, `-edited.${ext}`));
      toast.success("Image ready");
    }, { bytesIn: file.size, errorToast: "Could not export image" });
    setProcessing(false);
  };

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setFile(null);
    setPreviewUrl(null);
    setResultUrl(null);
    imgRef.current = null;
    const v: Record<string, number> = {};
    controls.forEach((c) => (v[c.key] = c.defaultValue));
    setValues(v);
    setHistory([]);
    setHistoryIndex(-1);
  };

  return (
    <ToolPageLayout title={title} description={description} icon={icon} colorClass={colorClass}>
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" sublabel="Supports JPG, PNG, WEBP, GIF, BMP" />
        ) : (
          <div className="space-y-6">
            {/* Canvas / Comparison View */}
            {showCompare && previewUrl && resultUrl ? (
              <ImageCompare originalSrc={previewUrl} processedSrc={resultUrl} />
            ) : (
              <Card className="border-border/50 bg-card/50 overflow-hidden">
                <CardContent className="p-4 flex justify-center">
                  <canvas ref={canvasRef} className="max-h-[400px] max-w-full rounded-lg object-contain" style={{ imageRendering: "auto" }} />
                </CardContent>
              </Card>
            )}

            {/* Toolbar */}
            <div className="flex items-center gap-2 flex-wrap">
              <Button variant="ghost" size="sm" onClick={undo} disabled={historyIndex <= 0} className="h-8">
                <Undo2 className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="sm" onClick={redo} disabled={historyIndex >= history.length - 1} className="h-8">
                <Redo2 className="h-4 w-4" />
              </Button>
              <div className="w-px h-6 bg-border mx-1" />
              <Button variant={showCompare ? "secondary" : "ghost"} size="sm" className="h-8 text-xs" onClick={() => setShowCompare(!showCompare)}>
                Compare
              </Button>
              <div className="ml-auto flex gap-1 rounded-lg border border-border overflow-hidden">
                {(["png", "jpeg", "webp"] as const).map((fmt) => (
                  <button key={fmt} onClick={() => setOutputFormat(fmt)} className={cn("px-2.5 py-1 text-xs font-medium transition-colors", outputFormat === fmt ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted")}>
                    {fmt.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Controls */}
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 space-y-5">
                {controls.map((c) => (
                  <div key={c.key} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-foreground">{c.label}</label>
                      <span className="text-sm font-mono text-muted-foreground">{values[c.key]}{c.unit || ""}</span>
                    </div>
                    <Slider
                      value={[values[c.key]]}
                      onValueChange={([v]) => updateValue(c.key, v)}
                      onValueCommit={() => commitValue()}
                      min={c.min}
                      max={c.max}
                      step={c.step}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>

            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={reset}>Choose Another</Button>
              <Button onClick={handleDownload} disabled={processing}>
                {processing ? <><RotateCw className="mr-2 h-4 w-4 animate-spin" />Processing...</> : <><Download className="mr-2 h-4 w-4" />Download Result</>}
              </Button>
            </div>
          </div>
        )}

        <HowToUseSection steps={["Upload your image", "Adjust settings with sliders (undo/redo available)", "Toggle Compare to see before/after", "Select output format and download"]} />
        <FAQSection toolName={title} />
        <RelatedToolsGrid currentToolHref={href} />
      </div>
    </ToolPageLayout>
  );
};

export default ImageEditTool;
