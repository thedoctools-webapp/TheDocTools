import { useState, useCallback, useRef, useEffect } from "react";
import { Droplets, Download } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

const ImageWatermarkPreviewer = () => {
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("WATERMARK");
  const [fontSize, setFontSize] = useState(48);
  const [opacity, setOpacity] = useState(30);
  const [posX, setPosX] = useState(50);
  const [posY, setPosY] = useState(50);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const draw = useCallback(() => {
    if (!imgRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const img = imgRef.current;
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    ctx.globalAlpha = opacity / 100;
    ctx.font = `${fontSize}px sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, (posX / 100) * canvas.width, (posY / 100) * canvas.height);
    ctx.globalAlpha = 1;
  }, [text, fontSize, opacity, posX, posY]);

  useEffect(() => { draw(); }, [draw]);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    const img = new Image();
    img.onload = () => { imgRef.current = img; draw(); };
    img.src = URL.createObjectURL(f);
  }, [draw]);

  const handleDownload = () => {
    canvasRef.current?.toBlob((blob) => { if (blob) saveAs(blob, "watermarked.png"); });
  };

  return (
    <ToolPageLayout title="Image Watermark Previewer" description="Position and preview watermark text on your images" icon={Droplets} colorClass="bg-tool-watermark">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" />
        ) : (
          <div className="space-y-4">
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-4 flex justify-center">
                <canvas ref={canvasRef} className="max-h-[400px] max-w-full rounded-lg object-contain" />
              </CardContent>
            </Card>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Watermark Text</Label>
                <Input value={text} onChange={e => setText(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Font Size: {fontSize}px</Label>
                <Slider value={[fontSize]} onValueChange={([v]) => setFontSize(v)} min={12} max={200} step={2} />
              </div>
              <div className="space-y-1.5">
                <Label>Opacity: {opacity}%</Label>
                <Slider value={[opacity]} onValueChange={([v]) => setOpacity(v)} min={5} max={100} step={5} />
              </div>
              <div className="space-y-1.5">
                <Label>X Position: {posX}%</Label>
                <Slider value={[posX]} onValueChange={([v]) => setPosX(v)} min={0} max={100} step={1} />
              </div>
              <div className="space-y-1.5">
                <Label>Y Position: {posY}%</Label>
                <Slider value={[posY]} onValueChange={([v]) => setPosY(v)} min={0} max={100} step={1} />
              </div>
            </div>
            <div className="flex gap-2 justify-center">
              <Button variant="outline" onClick={() => setFile(null)}>Try Another</Button>
              <Button onClick={handleDownload}><Download className="mr-2 h-4 w-4" />Download</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload your image", "Enter watermark text", "Adjust position, size, and opacity", "Download the result"]} />
        <FAQSection toolName="Image Watermark Previewer" />
        <RelatedToolsGrid currentToolHref="/image-watermark-previewer" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageWatermarkPreviewer;
