import { Crop } from "lucide-react";
import { useState, useCallback, useRef, useEffect } from "react";
import { Download, RotateCw } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const ImageCropper = () => {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [cropW, setCropW] = useState(0);
  const [cropH, setCropH] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const imgDisplayRef = useRef<HTMLImageElement>(null);
  const [processing, setProcessing] = useState(false);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    setFile(f);
    setPreviewUrl(url);
    const img = new window.Image();
    img.onload = () => {
      setImgEl(img);
      setCropX(0); setCropY(0);
      setCropW(img.width); setCropH(img.height);
    };
    img.src = url;
  }, []);

  const getScale = () => {
    if (!imgDisplayRef.current || !imgEl) return 1;
    return imgDisplayRef.current.clientWidth / imgEl.width;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    const rect = imgDisplayRef.current?.getBoundingClientRect();
    if (!rect) return;
    const scale = getScale();
    setIsDragging(true);
    const x = (e.clientX - rect.left) / scale;
    const y = (e.clientY - rect.top) / scale;
    setDragStart({ x, y });
    setCropX(Math.round(x)); setCropY(Math.round(y));
    setCropW(0); setCropH(0);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !imgDisplayRef.current) return;
    const rect = imgDisplayRef.current.getBoundingClientRect();
    const scale = getScale();
    const x = (e.clientX - rect.left) / scale;
    const y = (e.clientY - rect.top) / scale;
    setCropW(Math.round(Math.abs(x - dragStart.x)));
    setCropH(Math.round(Math.abs(y - dragStart.y)));
    setCropX(Math.round(Math.min(x, dragStart.x)));
    setCropY(Math.round(Math.min(y, dragStart.y)));
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleDownload = () => {
    if (!imgEl || !file) return;
    setProcessing(true);
    const canvas = document.createElement("canvas");
    canvas.width = cropW || imgEl.width;
    canvas.height = cropH || imgEl.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(imgEl, cropX, cropY, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (blob) saveAs(blob, file.name.replace(/\.[^.]+$/, "-cropped.png"));
      setProcessing(false);
    }, "image/png");
  };

  const reset = () => { if (previewUrl) URL.revokeObjectURL(previewUrl); setFile(null); setPreviewUrl(null); setImgEl(null); };
  const scale = getScale();

  return (
    <ToolPageLayout title="Image Cropper" description="Crop images with a visual selection tool. Drag to select the area you want to keep." icon={Crop} colorClass="bg-tool-image-crop">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" />
        ) : (
          <div className="space-y-6">
            <Card className="border-border/50 bg-card/50 overflow-hidden">
              <CardContent className="p-4">
                <div className="relative inline-block cursor-crosshair select-none" onMouseDown={handleMouseDown} onMouseMove={handleMouseMove} onMouseUp={handleMouseUp} onMouseLeave={handleMouseUp}>
                  <img ref={imgDisplayRef} src={previewUrl!} alt="Preview" className="max-h-[400px] max-w-full rounded-lg" draggable={false} />
                  {cropW > 0 && cropH > 0 && (
                    <div className="absolute border-2 border-primary bg-primary/10 pointer-events-none"
                      style={{ left: cropX * scale, top: cropY * scale, width: cropW * scale, height: cropH * scale }} />
                  )}
                </div>
              </CardContent>
            </Card>
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-4 flex flex-wrap gap-4 items-center">
                <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">X:</span><Input type="number" value={cropX} onChange={(e) => setCropX(Number(e.target.value))} className="w-20" /></div>
                <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">Y:</span><Input type="number" value={cropY} onChange={(e) => setCropY(Number(e.target.value))} className="w-20" /></div>
                <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">W:</span><Input type="number" value={cropW} onChange={(e) => setCropW(Number(e.target.value))} className="w-20" /></div>
                <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">H:</span><Input type="number" value={cropH} onChange={(e) => setCropH(Number(e.target.value))} className="w-20" /></div>
              </CardContent>
            </Card>
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={reset}>Choose Another</Button>
              <Button onClick={handleDownload} disabled={processing}>
                {processing ? <><RotateCw className="mr-2 h-4 w-4 animate-spin" />Processing...</> : <><Download className="mr-2 h-4 w-4" />Download Cropped</>}
              </Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your image", "Drag to select crop area or enter dimensions", "Click Download to save the cropped image"]} />
        <FAQSection toolName="Image Cropper" />
        <RelatedToolsGrid currentToolHref="/image-cropper" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageCropper;
