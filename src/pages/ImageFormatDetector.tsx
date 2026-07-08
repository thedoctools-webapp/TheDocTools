import { useState, useCallback } from "react";
import { Search } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToolRun } from "@/hooks/useToolRun";

const formatBytes = (bytes: number) => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
};

const detectFormat = async (file: File): Promise<string> => {
  const arr = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (arr[0] === 0x89 && arr[1] === 0x50) return "PNG";
  if (arr[0] === 0xff && arr[1] === 0xd8) return "JPEG";
  if (arr[0] === 0x47 && arr[1] === 0x49 && arr[2] === 0x46) return "GIF";
  if (arr[0] === 0x42 && arr[1] === 0x4d) return "BMP";
  if (arr[8] === 0x57 && arr[9] === 0x45 && arr[10] === 0x42 && arr[11] === 0x50) return "WebP";
  if (arr[0] === 0x52 && arr[1] === 0x49 && arr[2] === 0x46 && arr[3] === 0x46) return "WebP/RIFF";
  if (file.name.toLowerCase().endsWith(".svg") || file.type === "image/svg+xml") return "SVG";
  if (file.type.includes("heic") || file.name.toLowerCase().endsWith(".heic")) return "HEIC";
  return file.type || "Unknown";
};

const ImageFormatDetector = () => {
  const { run } = useToolRun("image-format-detector");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [format, setFormat] = useState<string | null>(null);

  const handleFile = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    await run(async () => {
      const detected = await detectFormat(f);
      setFormat(detected);
    }, { bytesIn: f.size, errorToast: "Could not detect format" });
  }, [run]);

  const rows = file && format
    ? [
        ["Detected Format", format],
        ["MIME Type", file.type || "N/A"],
        ["File Extension", file.name.split(".").pop()?.toUpperCase() || "N/A"],
        ["File Size", formatBytes(file.size)],
        ["File Name", file.name],
      ]
    : [];

  return (
    <ToolPageLayout title="Image Format Detector" description="Detect the true format of any image file" icon={Search} colorClass="bg-tool-format-detect">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/*,.heic,.heif,.bmp,.svg" onFilesSelected={handleFile} label="Drop your image here" sublabel="Detect the real format by reading file headers" />
        ) : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-4 flex justify-center">
                {previewUrl && <img src={previewUrl} alt="Uploaded image format preview" className="max-h-[250px] rounded-lg object-contain" />}
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <h3 className="text-sm font-medium text-foreground">Detected Format</h3>
                  <Badge variant="secondary" className="text-base">{format}</Badge>
                </div>
                <table className="w-full text-sm">
                  <tbody>
                    {rows.map(([key, val]) => (
                      <tr key={key} className="border-b border-border last:border-0">
                        <td className="py-2 font-medium text-foreground w-1/3">{key}</td>
                        <td className="py-2 text-muted-foreground">{val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => { setFile(null); setPreviewUrl(null); setFormat(null); }}>Check Another</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload any image file", "The tool reads file headers to detect format", "View the true format, MIME type and details", "Works even when file extension is wrong"]} />
        <FAQSection toolName="Image Format Detector" />
        <RelatedToolsGrid currentToolHref="/image-format-detector" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageFormatDetector;
