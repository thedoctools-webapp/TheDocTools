import { useState, useCallback } from "react";
import { Eye } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const ImageTransparencyChecker = () => {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [hasTransparency, setHasTransparency] = useState<boolean | null>(null);
  const [transparentPixels, setTransparentPixels] = useState(0);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] < 255) count++;
      }
      setTransparentPixels(count);
      setHasTransparency(count > 0);
    };
    img.src = URL.createObjectURL(f);
  }, []);

  return (
    <ToolPageLayout title="Image Transparency Checker" description="Check if your image has transparent pixels" icon={Eye} colorClass="bg-tool-image-filters">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" />
        ) : (
          <div className="space-y-4">
            <Card className="border-border/50 bg-card/50 overflow-hidden">
              <CardContent className="p-4 flex justify-center">
                <div className="relative" style={{ backgroundImage: "repeating-conic-gradient(hsl(var(--muted)) 0% 25%, transparent 0% 50%)", backgroundSize: "16px 16px" }}>
                  {previewUrl && <img src={previewUrl} alt="Preview" className="max-h-[400px] max-w-full object-contain" />}
                </div>
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 text-center space-y-2">
                <div className={`text-2xl font-bold ${hasTransparency ? "text-green-500" : "text-orange-500"}`}>
                  {hasTransparency ? "✓ Has Transparency" : "✗ No Transparency"}
                </div>
                <p className="text-sm text-muted-foreground">
                  {transparentPixels.toLocaleString()} transparent pixel{transparentPixels !== 1 ? "s" : ""} found
                </p>
              </CardContent>
            </Card>
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => { setFile(null); setPreviewUrl(null); setHasTransparency(null); }}>Try Another</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload a PNG or WebP image", "View with checkerboard background", "See transparency analysis result"]} />
        <FAQSection toolName="Image Transparency Checker" />
        <RelatedToolsGrid currentToolHref="/image-transparency-checker" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageTransparencyChecker;
