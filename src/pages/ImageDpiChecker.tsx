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

const formatBytes = (bytes: number) => {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
};

const extractDpi = async (file: File): Promise<{ dpiX: number; dpiY: number } | null> => {
  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);

  // JPEG: look for JFIF APP0 marker
  if (view.getUint8(0) === 0xff && view.getUint8(1) === 0xd8) {
    let offset = 2;
    while (offset < buffer.byteLength - 4) {
      if (view.getUint8(offset) === 0xff && view.getUint8(offset + 1) === 0xe0) {
        const units = view.getUint8(offset + 11);
        const xDensity = view.getUint16(offset + 12);
        const yDensity = view.getUint16(offset + 14);
        if (units === 1) return { dpiX: xDensity, dpiY: yDensity };
        if (units === 2) return { dpiX: Math.round(xDensity * 2.54), dpiY: Math.round(yDensity * 2.54) };
        return { dpiX: xDensity, dpiY: yDensity };
      }
      offset++;
    }
  }

  // PNG: look for pHYs chunk
  if (view.getUint8(0) === 0x89 && view.getUint8(1) === 0x50) {
    let offset = 8;
    while (offset < buffer.byteLength - 12) {
      const len = view.getUint32(offset);
      const type = String.fromCharCode(view.getUint8(offset + 4), view.getUint8(offset + 5), view.getUint8(offset + 6), view.getUint8(offset + 7));
      if (type === "pHYs") {
        const ppuX = view.getUint32(offset + 8);
        const ppuY = view.getUint32(offset + 12);
        const unit = view.getUint8(offset + 16);
        if (unit === 1) return { dpiX: Math.round(ppuX / 39.3701), dpiY: Math.round(ppuY / 39.3701) };
        return { dpiX: ppuX, dpiY: ppuY };
      }
      offset += 12 + len;
    }
  }

  return null;
};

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

  const effectiveDpi = dpi || { dpiX: 72, dpiY: 72 };
  const printW = dims ? (dims.w / effectiveDpi.dpiX).toFixed(2) : "—";
  const printH = dims ? (dims.h / effectiveDpi.dpiY).toFixed(2) : "—";

  const rows = file && checked
    ? [
        ["Horizontal DPI", dpi ? `${dpi.dpiX}` : "Not embedded (default 72)"],
        ["Vertical DPI", dpi ? `${dpi.dpiY}` : "Not embedded (default 72)"],
        ["Pixel Dimensions", dims ? `${dims.w} × ${dims.h} px` : "—"],
        ["Print Size (inches)", `${printW} × ${printH} in`],
        ["Print Quality", effectiveDpi.dpiX >= 300 ? "High (Print ready)" : effectiveDpi.dpiX >= 150 ? "Medium (Good for web)" : "Low (Screen only)"],
        ["File Size", formatBytes(file.size)],
      ]
    : [];

  return (
    <ToolPageLayout title="Image DPI Checker" description="Check the DPI (dots per inch) of any image" icon={Ruler} colorClass="bg-tool-dpi-checker">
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
                  <Badge variant={effectiveDpi.dpiX >= 300 ? "default" : "secondary"}>
                    {effectiveDpi.dpiX} DPI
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
