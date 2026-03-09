import { useState, useCallback, useRef, useEffect } from "react";
import { Instagram, Download, RotateCw, Type } from "lucide-react";
import { saveAs } from "file-saver";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const gradientOverlays = [
  { label: "None", value: "none" },
  { label: "Dark Fade", value: "linear-gradient(to bottom, transparent 40%, rgba(0,0,0,0.8))" },
  { label: "Purple Haze", value: "linear-gradient(135deg, rgba(128,0,255,0.4), rgba(255,0,128,0.4))" },
  { label: "Sunset", value: "linear-gradient(to bottom, rgba(255,94,58,0.3), rgba(255,149,0,0.3))" },
  { label: "Ocean", value: "linear-gradient(to bottom, rgba(0,150,255,0.3), rgba(0,255,200,0.3))" },
  { label: "Midnight", value: "linear-gradient(to bottom, rgba(0,0,0,0.6), rgba(30,0,80,0.6))" },
];

interface TextOverlay {
  text: string;
  style: "headline" | "subtitle" | "hashtag";
  yPosition: number; // 0-1
}

const styleConfigs = {
  headline: { size: 72, weight: "bold", color: "#ffffff" },
  subtitle: { size: 36, weight: "normal", color: "#ffffffcc" },
  hashtag: { size: 28, weight: "normal", color: "#ffffffaa" },
};

const STORY_W = 1080;
const STORY_H = 1920;

const InstagramStoryMaker = () => {
  const [file, setFile] = useState<File | null>(null);
  const [imgElement, setImgElement] = useState<HTMLImageElement | null>(null);
  const [overlay, setOverlay] = useState(gradientOverlays[1].value);
  const [texts, setTexts] = useState<TextOverlay[]>([
    { text: "Your Headline", style: "headline", yPosition: 0.75 },
  ]);
  const [processing, setProcessing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    const img = new window.Image();
    img.onload = () => setImgElement(img);
    img.src = URL.createObjectURL(f);
  }, []);

  // Redraw
  useEffect(() => {
    if (!imgElement || !canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.width = STORY_W;
    canvas.height = STORY_H;
    const ctx = canvas.getContext("2d")!;

    // Cover fill the image
    const scale = Math.max(STORY_W / imgElement.width, STORY_H / imgElement.height);
    const sw = STORY_W / scale;
    const sh = STORY_H / scale;
    const sx = (imgElement.width - sw) / 2;
    const sy = (imgElement.height - sh) / 2;
    ctx.drawImage(imgElement, sx, sy, sw, sh, 0, 0, STORY_W, STORY_H);

    // Gradient overlay
    if (overlay !== "none") {
      const grad = ctx.createLinearGradient(0, 0, 0, STORY_H);
      // Parse CSS gradient is complex; use a solid semi-transparent overlay as fallback
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      if (overlay.includes("rgba")) {
        ctx.fillStyle = "rgba(0,0,0,0.01)"; // minimal base
      }
      ctx.fillRect(0, 0, STORY_W, STORY_H);

      // Draw the gradient manually based on preset
      if (overlay.includes("0,0,0,0.8")) {
        const g = ctx.createLinearGradient(0, STORY_H * 0.4, 0, STORY_H);
        g.addColorStop(0, "transparent");
        g.addColorStop(1, "rgba(0,0,0,0.8)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, STORY_W, STORY_H);
      } else if (overlay.includes("128,0,255")) {
        const g = ctx.createLinearGradient(0, 0, STORY_W, STORY_H);
        g.addColorStop(0, "rgba(128,0,255,0.4)");
        g.addColorStop(1, "rgba(255,0,128,0.4)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, STORY_W, STORY_H);
      } else if (overlay.includes("255,94,58")) {
        const g = ctx.createLinearGradient(0, 0, 0, STORY_H);
        g.addColorStop(0, "rgba(255,94,58,0.3)");
        g.addColorStop(1, "rgba(255,149,0,0.3)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, STORY_W, STORY_H);
      } else if (overlay.includes("0,150,255")) {
        const g = ctx.createLinearGradient(0, 0, 0, STORY_H);
        g.addColorStop(0, "rgba(0,150,255,0.3)");
        g.addColorStop(1, "rgba(0,255,200,0.3)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, STORY_W, STORY_H);
      } else if (overlay.includes("30,0,80")) {
        const g = ctx.createLinearGradient(0, 0, 0, STORY_H);
        g.addColorStop(0, "rgba(0,0,0,0.6)");
        g.addColorStop(1, "rgba(30,0,80,0.6)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, STORY_W, STORY_H);
      }
    }

    // Draw text overlays
    texts.forEach((t) => {
      const config = styleConfigs[t.style];
      ctx.font = `${config.weight} ${config.size}px Arial`;
      ctx.fillStyle = config.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 20;
      ctx.fillText(t.text, STORY_W / 2, t.yPosition * STORY_H);
      ctx.shadowColor = "transparent";
    });
  }, [imgElement, overlay, texts]);

  const updateText = (index: number, field: keyof TextOverlay, value: string | number) => {
    setTexts((prev) => prev.map((t, i) => (i === index ? { ...t, [field]: value } : t)));
  };

  const addText = () => {
    setTexts((prev) => [...prev, { text: "#hashtag", style: "hashtag", yPosition: 0.88 }]);
  };

  const removeText = (index: number) => {
    setTexts((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDownload = () => {
    if (!canvasRef.current) return;
    setProcessing(true);
    canvasRef.current.toBlob((blob) => {
      if (blob) saveAs(blob, "instagram-story.png");
      setProcessing(false);
    }, "image/png");
  };

  const reset = () => {
    setFile(null);
    setImgElement(null);
  };

  return (
    <ToolPageLayout
      title="Instagram Story Maker"
      description="Design beautiful 1080×1920 Instagram stories with text overlays and gradient effects."
      icon={Instagram}
      colorClass="bg-tool-story-maker"
    >
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone
            accept="image/*"
            onFilesSelected={handleFile}
            label="Drop your background image"
            sublabel="It will be auto-cropped to 9:16 story format"
          />
        ) : (
          <div className="space-y-6">
            {/* Preview */}
            <div className="flex justify-center">
              <Card className="border-border/50 bg-card/50 overflow-hidden">
                <CardContent className="p-4">
                  <canvas
                    ref={canvasRef}
                    className="rounded-lg"
                    style={{ width: 270, height: 480 }}
                  />
                </CardContent>
              </Card>
            </div>

            {/* Overlay selector */}
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 space-y-4">
                <h3 className="font-display font-semibold text-foreground">Gradient Overlay</h3>
                <div className="flex flex-wrap gap-2">
                  {gradientOverlays.map((g) => (
                    <Button
                      key={g.label}
                      size="sm"
                      variant={overlay === g.value ? "default" : "outline"}
                      onClick={() => setOverlay(g.value)}
                    >
                      {g.label}
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Text overlays */}
            <Card className="border-border/50 bg-card/50">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-semibold text-foreground">Text Overlays</h3>
                  <Button size="sm" variant="outline" onClick={addText} disabled={texts.length >= 4}>
                    <Type className="mr-1 h-3 w-3" /> Add Text
                  </Button>
                </div>
                {texts.map((t, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-3 border-b border-border/50 pb-3 last:border-0">
                    <Input
                      value={t.text}
                      onChange={(e) => updateText(i, "text", e.target.value)}
                      className="flex-1 min-w-[200px]"
                    />
                    <Select value={t.style} onValueChange={(v) => updateText(i, "style", v)}>
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="headline">Headline</SelectItem>
                        <SelectItem value="subtitle">Subtitle</SelectItem>
                        <SelectItem value="hashtag">Hashtag</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Y:</span>
                      <input
                        type="range"
                        min={0.1}
                        max={0.95}
                        step={0.01}
                        value={t.yPosition}
                        onChange={(e) => updateText(i, "yPosition", parseFloat(e.target.value))}
                        className="w-20"
                      />
                    </div>
                    {texts.length > 1 && (
                      <Button size="sm" variant="ghost" onClick={() => removeText(i)} className="text-destructive">✕</Button>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={reset}>Choose Another</Button>
              <Button onClick={handleDownload} disabled={processing}>
                {processing ? <><RotateCw className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : <><Download className="mr-2 h-4 w-4" /> Download Story</>}
              </Button>
            </div>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
};

export default InstagramStoryMaker;
