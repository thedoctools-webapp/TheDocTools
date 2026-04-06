import { useState, useCallback, useRef } from "react";
import { Terminal } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import FileUploadZone from "@/components/FileUploadZone";
import HowToUseSection from "@/components/HowToUseSection";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";

const ASCII_CHARS = " .:-=+*#%@";

const ImageToAscii = () => {
  const [file, setFile] = useState<File | null>(null);
  const [ascii, setAscii] = useState("");
  const [width, setWidth] = useState(100);
  const preRef = useRef<HTMLPreElement>(null);

  const generate = useCallback((img: HTMLImageElement, w: number) => {
    const canvas = document.createElement("canvas");
    const aspect = img.height / img.width;
    const h = Math.round(w * aspect * 0.5);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    let result = "";
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
        const charIdx = Math.floor((brightness / 255) * (ASCII_CHARS.length - 1));
        result += ASCII_CHARS[charIdx];
      }
      result += "\n";
    }
    setAscii(result);
  }, []);

  const imgRef = useRef<HTMLImageElement | null>(null);

  const handleFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    const img = new Image();
    img.onload = () => { imgRef.current = img; generate(img, width); };
    img.src = URL.createObjectURL(f);
  }, [width, generate]);

  const handleWidthChange = ([v]: number[]) => {
    setWidth(v);
    if (imgRef.current) generate(imgRef.current, v);
  };

  const handleCopy = () => { navigator.clipboard.writeText(ascii); toast.success("Copied!"); };

  return (
    <ToolPageLayout title="Image to ASCII Art" description="Convert images to ASCII art characters" icon={Terminal} colorClass="bg-tool-dev-text">
      <div className="mx-auto max-w-4xl space-y-8">
        {!file ? (
          <FileUploadZone accept="image/*" onFilesSelected={handleFile} label="Drop your image here" />
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm"><span>Output Width</span><span className="font-mono">{width} chars</span></div>
              <Slider value={[width]} onValueChange={handleWidthChange} min={40} max={200} step={5} />
            </div>
            <Card className="border-border/50 bg-card/50 overflow-auto">
              <CardContent className="p-4">
                <pre ref={preRef} className="text-[4px] leading-[5px] sm:text-[6px] sm:leading-[7px] font-mono whitespace-pre">{ascii}</pre>
              </CardContent>
            </Card>
            <div className="flex gap-2 justify-center">
              <Button variant="outline" onClick={() => { setFile(null); setAscii(""); }}>Try Another</Button>
              <Button onClick={handleCopy}>Copy ASCII</Button>
            </div>
          </div>
        )}
        <HowToUseSection steps={["Upload an image", "Adjust output width", "Copy the ASCII art"]} />
        <FAQSection toolName="Image to ASCII Art" />
        <RelatedToolsGrid currentToolHref="/image-to-ascii" />
      </div>
    </ToolPageLayout>
  );
};

export default ImageToAscii;
