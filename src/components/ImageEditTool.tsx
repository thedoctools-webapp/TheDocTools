import { useState, useCallback, useRef, useEffect } from "react";
import { Download, RotateCw, LucideIcon } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";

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
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, number>>(() => {
    const v: Record<string, number> = {};
    controls.forEach((c) => (v[c.key] = c.defaultValue));
    return v;
  });
  const [processing, setProcessing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    setFile(f);
    setPreviewUrl(url);
    const img = new window.Image();
    img.onload = () => { imgRef.current = img; };
    img.src = url;
  }, []);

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
  }, [values, file, processImage]);

  const updateValue = (key: string, val: number) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  const handleDownload = () => {
    if (!canvasRef.current || !file) return;
    setProcessing(true);
    canvasRef.current.toBlob((blob) => {
      if (blob) saveAs(blob, file.name.replace(/\.[^.]+$/, `-edited.png`));
      setProcessing(false);
    }, "image/png");
  };

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    imgRef.current = null;
    const v: Record<string, number> = {};
    controls.forEach((c) => (v[c.key] = c.defaultValue));
    setValues(v);
  };

  return (
    <ToolPageLayout title={title} description={description} icon={icon} colorClass={colorClass}>
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" sublabel="Supports JPG, PNG, WEBP, GIF, BMP" />
        ) : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50 overflow-hidden">
              <CardContent className="p-4 flex justify-center">
                <canvas ref={canvasRef} className="max-h-[400px] max-w-full rounded-lg object-contain" style={{ imageRendering: "auto" }} />
              </CardContent>
            </Card>

            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 space-y-5">
                {controls.map((c) => (
                  <div key={c.key} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-foreground">{c.label}</label>
                      <span className="text-sm text-muted-foreground">{values[c.key]}{c.unit || ""}</span>
                    </div>
                    <Slider value={[values[c.key]]} onValueChange={([v]) => updateValue(c.key, v)} min={c.min} max={c.max} step={c.step} />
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

        <HowToUseSection steps={["Upload your image", "Adjust the settings using the sliders", "Preview the result in real-time", "Download the processed image"]} />
        <FAQSection toolName={title} />
        <RelatedToolsGrid currentToolHref={href} />
      </div>
    </ToolPageLayout>
  );
};

export default ImageEditTool;
