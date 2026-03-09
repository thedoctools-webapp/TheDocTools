import { useState, useRef, useEffect } from "react";
import { ImageIcon, Upload, Download, RotateCcw, Sun, Contrast, Palette } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";

const PhotoEditor = () => {
  const [image, setImage] = useState<string | null>(null);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [grayscale, setGrayscale] = useState(0);
  const [blur, setBlur] = useState(0);
  const [sepia, setSepia] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const resetFilters = () => {
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setGrayscale(0);
    setBlur(0);
    setSepia(0);
  };

  const getFilterString = () => {
    return `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) grayscale(${grayscale}%) blur(${blur}px) sepia(${sepia}%)`;
  };

  const downloadImage = () => {
    if (!canvasRef.current || !imageRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = imageRef.current;
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    ctx.filter = getFilterString();
    ctx.drawImage(img, 0, 0);

    const link = document.createElement("a");
    link.download = "edited-photo.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <UtilityToolLayout
      title="Photo Editor"
      description="Basic crop, brightness, contrast, and filters"
      icon={ImageIcon}
      colorClass="bg-violet-500"
    >
      <canvas ref={canvasRef} className="hidden" />

      {!image ? (
        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed bg-muted/30 p-12">
          <Upload className="h-16 w-16 text-muted-foreground mb-4" />
          <p className="text-muted-foreground mb-4">Upload an image to start editing</p>
          <label>
            <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            <Button asChild>
              <span>Select Image</span>
            </Button>
          </label>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-xl border bg-card p-4 overflow-hidden">
            <div className="relative aspect-video flex items-center justify-center bg-muted rounded-lg overflow-hidden">
              <img
                ref={(el) => { imageRef.current = el; }}
                src={image}
                alt="Preview"
                className="max-w-full max-h-full object-contain"
                style={{ filter: getFilterString() }}
              />
            </div>
            <div className="flex gap-2 mt-4">
              <label className="flex-1">
                <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                <Button variant="outline" className="w-full" asChild>
                  <span><Upload className="h-4 w-4" /> Change Image</span>
                </Button>
              </label>
              <Button variant="outline" onClick={resetFilters}>
                <RotateCcw className="h-4 w-4" /> Reset
              </Button>
              <Button onClick={downloadImage}>
                <Download className="h-4 w-4" /> Download
              </Button>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-6 space-y-6">
            <h3 className="font-semibold">Adjustments</h3>

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label className="flex items-center gap-2"><Sun className="h-4 w-4" /> Brightness</Label>
                  <span className="text-sm text-muted-foreground">{brightness}%</span>
                </div>
                <Slider value={[brightness]} onValueChange={([v]) => setBrightness(v)} min={0} max={200} step={1} />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label className="flex items-center gap-2"><Contrast className="h-4 w-4" /> Contrast</Label>
                  <span className="text-sm text-muted-foreground">{contrast}%</span>
                </div>
                <Slider value={[contrast]} onValueChange={([v]) => setContrast(v)} min={0} max={200} step={1} />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label className="flex items-center gap-2"><Palette className="h-4 w-4" /> Saturation</Label>
                  <span className="text-sm text-muted-foreground">{saturation}%</span>
                </div>
                <Slider value={[saturation]} onValueChange={([v]) => setSaturation(v)} min={0} max={200} step={1} />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label>Grayscale</Label>
                  <span className="text-sm text-muted-foreground">{grayscale}%</span>
                </div>
                <Slider value={[grayscale]} onValueChange={([v]) => setGrayscale(v)} min={0} max={100} step={1} />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label>Sepia</Label>
                  <span className="text-sm text-muted-foreground">{sepia}%</span>
                </div>
                <Slider value={[sepia]} onValueChange={([v]) => setSepia(v)} min={0} max={100} step={1} />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label>Blur</Label>
                  <span className="text-sm text-muted-foreground">{blur}px</span>
                </div>
                <Slider value={[blur]} onValueChange={([v]) => setBlur(v)} min={0} max={10} step={0.5} />
              </div>
            </div>

            <div className="border-t pt-4">
              <h4 className="text-sm font-medium mb-3">Quick Presets</h4>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="sm" onClick={() => { setBrightness(110); setContrast(120); setSaturation(130); setGrayscale(0); setSepia(0); setBlur(0); }}>Vivid</Button>
                <Button variant="outline" size="sm" onClick={() => { setBrightness(100); setContrast(100); setSaturation(0); setGrayscale(100); setSepia(0); setBlur(0); }}>B&W</Button>
                <Button variant="outline" size="sm" onClick={() => { setBrightness(100); setContrast(100); setSaturation(100); setGrayscale(0); setSepia(60); setBlur(0); }}>Vintage</Button>
                <Button variant="outline" size="sm" onClick={() => { setBrightness(90); setContrast(120); setSaturation(80); setGrayscale(0); setSepia(0); setBlur(0); }}>Dramatic</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </UtilityToolLayout>
  );
};

export default PhotoEditor;
