import { useState, useCallback } from "react";
import { Palette } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { useToolRun } from "@/hooks/useToolRun";

const rgbToHex = (r: number, g: number, b: number) =>
  "#" + [r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("");

const extractColors = (img: HTMLImageElement, count: number): string[] => {
  const canvas = document.createElement("canvas");
  const size = 100;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;

  const buckets: Record<string, { r: number; g: number; b: number; count: number }> = {};
  for (let i = 0; i < data.length; i += 4) {
    const r = Math.round(data[i] / 32) * 32;
    const g = Math.round(data[i + 1] / 32) * 32;
    const b = Math.round(data[i + 2] / 32) * 32;
    const key = `${r},${g},${b}`;
    if (!buckets[key]) buckets[key] = { r, g, b, count: 0 };
    buckets[key].count++;
  }

  return Object.values(buckets)
    .sort((a, b) => b.count - a.count)
    .slice(0, count)
    .map((c) => rgbToHex(Math.min(c.r, 255), Math.min(c.g, 255), Math.min(c.b, 255)));
};

const ImageColorPalette = () => {
  const { run } = useToolRun("image-color-palette");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [colors, setColors] = useState<string[]>([]);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    const url = URL.createObjectURL(f);
    setPreviewUrl(url);
    run(async () => {
      const img = new window.Image();
      img.src = url;
      await img.decode();
      setColors(extractColors(img, 8));
    }, { bytesIn: f.size, errorToast: "Could not extract colors" });
  }, [run]);

  const copyColor = (hex: string) => {
    navigator.clipboard.writeText(hex);
    toast({ title: "Copied!", description: `${hex} copied to clipboard` });
  };

  return (
    <ToolPageLayout title="Image Color Palette" description="Extract dominant colors from any image" icon={Palette} colorClass="bg-tool-color-palette">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" sublabel="Extract color palette from any image" />
        ) : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-4 flex justify-center">
                {previewUrl && <img src={previewUrl} alt="Color palette source image" className="max-h-[300px] rounded-lg object-contain" />}
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6">
                <h3 className="text-sm font-medium text-foreground mb-4">Extracted Color Palette</h3>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
                  {colors.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => copyColor(hex)}
                      className="flex flex-col items-center gap-1.5 group cursor-pointer"
                    >
                      <div
                        className="w-12 h-12 rounded-lg border border-border shadow-sm group-hover:scale-110 transition-transform"
                        style={{ backgroundColor: hex }}
                      />
                      <span className="text-[10px] text-muted-foreground font-mono">{hex}</span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-4">Click a color to copy its hex code</p>
              </CardContent>
            </Card>
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => { setFile(null); setPreviewUrl(null); setColors([]); }}>Try Another Image</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your image", "View the extracted color palette", "Click any color to copy its hex code", "Use the colors in your designs"]} />
        <FAQSection toolName="Image Color Palette Generator" />
        <RelatedToolsGrid currentToolHref="/image-color-palette" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageColorPalette;
