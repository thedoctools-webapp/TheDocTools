import { useState, useCallback } from "react";
import { Info } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToolRun } from "@/hooks/useToolRun";

interface MetaInfo {
  name: string;
  size: string;
  type: string;
  lastModified: string;
  width: number;
  height: number;
}

const formatBytes = (bytes: number) => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
};

const ImageMetadataViewer = () => {
  const { run } = useToolRun("image-metadata-viewer");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [meta, setMeta] = useState<MetaInfo | null>(null);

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
      setMeta({
        name: f.name,
        size: formatBytes(f.size),
        type: f.type || "unknown",
        lastModified: new Date(f.lastModified).toLocaleString(),
        width: img.width,
        height: img.height,
      });
    }, { bytesIn: f.size, errorToast: "Could not read metadata" });
  }, [run]);

  const rows = meta
    ? [
        ["File Name", meta.name],
        ["File Size", meta.size],
        ["MIME Type", meta.type],
        ["Dimensions", `${meta.width} × ${meta.height} px`],
        ["Aspect Ratio", `${(meta.width / meta.height).toFixed(2)}:1`],
        ["Megapixels", `${((meta.width * meta.height) / 1e6).toFixed(2)} MP`],
        ["Last Modified", meta.lastModified],
      ]
    : [];

  return (
    <ToolPageLayout title="Image Metadata Viewer" description="View detailed metadata and properties of your images" icon={Info} colorClass="bg-tool-metadata-viewer">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" sublabel="Supports JPG, PNG, WebP, GIF, BMP, SVG" />
        ) : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-4 flex justify-center">
                {previewUrl && <img src={previewUrl} alt="Image metadata preview" className="max-h-[300px] rounded-lg object-contain" />}
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6">
                <table className="w-full text-sm">
                  <tbody>
                    {rows.map(([key, val]) => (
                      <tr key={key} className="border-b border-border last:border-0">
                        <td className="py-2.5 font-medium text-foreground w-1/3">{key}</td>
                        <td className="py-2.5 text-muted-foreground">{val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => { setFile(null); setPreviewUrl(null); setMeta(null); }}>Check Another Image</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your image", "View file metadata and properties", "Check dimensions, size and format", "Upload another image to compare"]} />
        <FAQSection toolName="Image Metadata Viewer" />
        <RelatedToolsGrid currentToolHref="/image-metadata-viewer" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageMetadataViewer;
