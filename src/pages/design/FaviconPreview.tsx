import { useState, useCallback } from "react";
import { Image } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const FaviconPreview = () => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setPreviewUrl(URL.createObjectURL(f));
  }, []);

  return (
    <ToolPageLayout title="Favicon Preview Tool" description="Preview how your favicon looks at different sizes and contexts" icon={Image} colorClass="bg-tool-dev-web">
      <div className="mx-auto max-w-4xl space-y-8">
        {!previewUrl ? (
          <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Upload favicon image" sublabel="Supports ICO, PNG, SVG" />
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[16, 32, 48, 64].map(size => (
                <Card key={size} className="border-border/50 bg-card/50">
                  <CardContent className="p-4 flex flex-col items-center gap-2">
                    <img src={previewUrl} alt="Favicon preview" width={size} height={size} className="rounded" style={{ imageRendering: "pixelated" }} />
                    <span className="text-xs text-muted-foreground">{size}x{size}</span>
                  </CardContent>
                </Card>
              ))}
            </div>
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-4">
                <p className="text-sm text-muted-foreground mb-3">Browser Tab Preview</p>
                <div className="flex items-center gap-2 bg-muted/50 rounded-lg px-3 py-2">
                  <img src={previewUrl} alt="Browser tab icon preview" width={16} height={16} />
                  <span className="text-sm text-foreground">My Website — Page Title</span>
                  <div className="ml-auto text-xs text-muted-foreground">×</div>
                </div>
              </CardContent>
            </Card>
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => setPreviewUrl(null)}>Try Another</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your favicon image", "Preview at 16x16, 32x32, 48x48, and 64x64", "See browser tab preview"]} />
        <FAQSection toolName="Favicon Preview" />
        <RelatedToolsGrid currentToolHref="/favicon-preview" />
      </div>
    </ToolPageLayout>
  );
};

export default FaviconPreview;
