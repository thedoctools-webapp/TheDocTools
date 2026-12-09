import { useState, useCallback } from "react";
import { Ruler } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToolRun } from "@/hooks/useToolRun";
import { readImageDpi } from "@/lib/imageDpi";

const formatBytes = (bytes: number) => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
};

const extractDpi = async (file: File) => readImageDpi(await file.arrayBuffer());

const ImageDpiChecker = () => {
  const { run } = useToolRun("image-dpi-checker");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dpi, setDpi] = useState<{ dpiX: number; dpiY: number } | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [checked, setChecked] = useState(false);

  const handleFile = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    const url = URL.createObjectURL(f);
    setPreviewUrl(url);
    await run(async () => {
      const result = await extractDpi(f);
      setDpi(result);
      const img = new window.Image();
      img.src = url;
      await img.decode();
      setDims({ w: img.width, h: img.height });
      setChecked(true);
    }, { bytesIn: f.size, errorToast: "Could not read DPI" });
  }, [run]);

  // Without a DPI in the file there is no print size or quality to state; nothing is assumed.
  const printSize = dims && dpi ? `${(dims.w / dpi.dpiX).toFixed(2)} × ${(dims.h / dpi.dpiY).toFixed(2)} in` : null;
  const at300 = dims ? `${(dims.w / 300).toFixed(2)} × ${(dims.h / 300).toFixed(2)} in` : "-";

  const rows = file && checked
    ? [
        ["Horizontal DPI", dpi ? `${dpi.dpiX}` : "Not stored in this file"],
        ["Vertical DPI", dpi ? `${dpi.dpiY}` : "Not stored in this file"],
        ["Pixel Dimensions", dims ? `${dims.w} × ${dims.h} px` : "-"],
        ["Print Size at the stored DPI", printSize ?? "Unknown (no DPI stored)"],
        ["Largest sharp print (300 DPI)", at300],
        ["File Size", formatBytes(file.size)],
      ]
    : [];

  return (
    <ToolPageLayout title="Image DPI Checker" description="Check the DPI (dots per inch) of any image" icon={Ruler} colorClass="bg-role-image">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/jpeg,image/png,image/*" onFilesSelected={handleFile} label="Drop your image here" sublabel="Check DPI for JPG and PNG images" />
        ) : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-4 flex justify-center">
                {previewUrl && <img src={previewUrl} alt="Image DPI preview" className="max-h-[250px] rounded-lg object-contain" />}
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <h3 className="text-sm font-medium text-foreground">DPI Information</h3>
                  <Badge variant={dpi && dpi.dpiX >= 300 ? "default" : "secondary"}>
                    {dpi ? `${dpi.dpiX} DPI` : "No DPI stored"}
                  </Badge>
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
              <Button variant="outline" onClick={() => { setFile(null); setPreviewUrl(null); setDpi(null); setDims(null); setChecked(false); }}>Check Another</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload a JPG or PNG image", "View the embedded DPI information", "Check print size and quality rating", "Determine if the image is print-ready"]} />
        <FAQSection toolName="Image DPI Checker" />
        <RelatedToolsGrid currentToolHref="/image-dpi-checker" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageDpiChecker;
