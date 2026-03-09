import { useState, useCallback, useRef, useEffect } from "react";
import { Type, Download, RotateCw, Bold, Italic } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const fonts = [
  "Arial", "Georgia", "Times New Roman", "Courier New",
  "Verdana", "Impact", "Comic Sans MS", "Trebuchet MS",
];

const AddTextToPhoto = () => {
  const [file, setFile] = useState<File | null>(null);
  const [imgElement, setImgElement] = useState<HTMLImageElement | null>(null);
  const [text, setText] = useState("Your text here");
  const [fontSize, setFontSize] = useState(48);
  const [fontFamily, setFontFamily] = useState("Arial");
  const [color, setColor] = useState("#ffffff");
  const [bold, setBold] = useState(true);
  const [italic, setItalic] = useState(false);
  const [textX, setTextX] = useState(0.5); // 0-1 relative position
  const [textY, setTextY] = useState(0.5);
  const [shadow, setShadow] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    const img = new window.Image();
    img.onload = () => setImgElement(img);
    img.src = URL.createObjectURL(f);
  }, []);

  // Redraw canvas whenever settings change
  useEffect(() => {
    if (!imgElement || !canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.width = imgElement.width;
    canvas.height = imgElement.height;
    const ctx = canvas.getContext("2d")!;

    ctx.drawImage(imgElement, 0, 0);

    const fontStyle = `${italic ? "italic " : ""}${bold ? "bold " : ""}${fontSize}px "${fontFamily}"`;
    ctx.font = fontStyle;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const x = textX * canvas.width;
    const y = textY * canvas.height;

    if (shadow) {
      ctx.shadowColor = "rgba(0,0,0,0.7)";
      ctx.shadowBlur = fontSize / 4;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 2;
    }

    ctx.fillText(text, x, y);
    ctx.shadowColor = "transparent";
  }, [imgElement, text, fontSize, fontFamily, color, bold, italic, textX, textY, shadow]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setTextX((e.clientX - rect.left) / rect.width);
    setTextY((e.clientY - rect.top) / rect.height);
  };

  const handleDownload = () => {
    if (!canvasRef.current || !file) return;
    canvasRef.current.toBlob((blob) => {
      if (blob) saveAs(blob, file.name.replace(/\.[^.]+$/, "-text.png"));
    }, "image/png");
  };

  const reset = () => {
    setFile(null);
    setImgElement(null);
  };

  return (
    <ToolPageLayout
      title="Add Text to Photo"
      description="Add captions, quotes, and text overlays to your images. Click on the image to position your text."
      icon={Type}
      colorClass="bg-tool-add-text"
    >
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone
            accept="image/*"
            onFilesSelected={handleFile}
            label="Drop your image here"
            sublabel="Upload a photo to add text"
          />
        ) : (
          <div className="space-y-6">
            {/* Canvas Preview */}
            <Card className="border-border/50 bg-card/50 overflow-hidden">
              <CardContent className="p-4 flex justify-center">
                <canvas
                  ref={canvasRef}
                  onClick={handleCanvasClick}
                  className="max-w-full max-h-[500px] cursor-crosshair rounded-lg object-contain"
                  style={{ width: "100%", height: "auto" }}
                />
              </CardContent>
            </Card>

            <p className="text-center text-xs text-muted-foreground">Click on the image to reposition text</p>

            {/* Text controls */}
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 space-y-4">
                <Input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Enter your text..."
                  className="text-lg"
                />

                <div className="flex flex-wrap items-center gap-4">
                  <Select value={fontFamily} onValueChange={setFontFamily}>
                    <SelectTrigger className="w-44">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {fonts.map((f) => (
                        <SelectItem key={f} value={f} style={{ fontFamily: f }}>{f}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">Size:</span>
                    <Slider
                      value={[fontSize]}
                      onValueChange={([v]) => setFontSize(v)}
                      min={12}
                      max={200}
                      className="w-32"
                    />
                    <span className="text-sm text-muted-foreground w-8">{fontSize}</span>
                  </div>

                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-9 w-9 cursor-pointer rounded border-0 p-0"
                  />

                  <Button
                    size="icon"
                    variant={bold ? "default" : "outline"}
                    onClick={() => setBold(!bold)}
                  >
                    <Bold className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant={italic ? "default" : "outline"}
                    onClick={() => setItalic(!italic)}
                  >
                    <Italic className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={reset}>Choose Another</Button>
              <Button onClick={handleDownload}>
                <Download className="mr-2 h-4 w-4" /> Download
              </Button>
            </div>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
};

export default AddTextToPhoto;
