import { useState } from "react";
import { Maximize2 } from "lucide-react";
import ToolPageShell from "@/components/ToolPageShell";
import FileUploadZone from "@/components/FileUploadZone";
import ProcessingView from "@/components/ProcessingView";
import DownloadResult from "@/components/DownloadResult";
import DownloadZipResult from "@/components/DownloadZipResult";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import { Button } from "@/components/ui/button";
import { useToolRun } from "@/hooks/useToolRun";
import { runBatch } from "@/lib/batchProcess";
import { toast } from "sonner";

type Stage = "upload" | "processing" | "done";
const MAX_PIXELS = 40_000_000; // keeps phones from running out of memory

async function loadBitmap(file: File): Promise<ImageBitmap> {
  return await createImageBitmap(file);
}

/** Upscale in 2x steps with high-quality smoothing, then apply a light unsharp mask. */
export async function upscaleImage(file: File, factor: number, sharpen: number): Promise<Uint8Array> {
  const bmp = await loadBitmap(file);
  let tw = Math.round(bmp.width * factor);
  let th = Math.round(bmp.height * factor);
  if (tw * th > MAX_PIXELS) {
    const s = Math.sqrt(MAX_PIXELS / (tw * th));
    tw = Math.floor(tw * s); th = Math.floor(th * s);
  }
  let src: CanvasImageSource = bmp;
  let w = bmp.width, h = bmp.height;
  while (w < tw || h < th) {
    const nw = Math.min(tw, w * 2), nh = Math.min(th, h * 2);
    const c = document.createElement("canvas");
    c.width = nw; c.height = nh;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src, 0, 0, nw, nh);
    src = c; w = nw; h = nh;
  }
  const out = document.createElement("canvas");
  out.width = w; out.height = h;
  const octx = out.getContext("2d")!;
  octx.drawImage(src, 0, 0);
  if (sharpen > 0) {
    const img = octx.getImageData(0, 0, w, h);
    const d = img.data, o = new Uint8ClampedArray(d);
    const a = sharpen;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        for (let ch = 0; ch < 3; ch++) {
          const blur = (o[i - 4 + ch] + o[i + 4 + ch] + o[i - w * 4 + ch] + o[i + w * 4 + ch]) / 4;
          d[i + ch] = o[i + ch] + a * (o[i + ch] - blur);
        }
      }
    }
    octx.putImageData(img, 0, 0);
  }
  bmp.close?.();
  const blob: Blob = await new Promise((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error("Encode failed"))), "image/png"));
  return new Uint8Array(await blob.arrayBuffer());
}

const ImageUpscaler = () => {
  const { run } = useToolRun("image-upscaler");
  const [factor, setFactor] = useState(2);
  const [sharpen, setSharpen] = useState(0.5);
  const [files, setFiles] = useState<File[]>([]);
  const [stage, setStage] = useState<Stage>("upload");
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("Upscaling...");
  const [outputs, setOutputs] = useState<{ name: string; data: Uint8Array }[]>([]);

  const handleFiles = async (incoming: File[]) => {
    if (!incoming.length) return;
    setFiles(incoming); setStage("processing"); setProgress(0);
    const result = await run(() => runBatch({
      files: incoming,
      onProgress: (pct, i, name) => { setProgress(pct); setMessage(`Upscaling ${i + 1} of ${incoming.length} | ${name}`); },
      process: async (f) => ({
        name: `${f.name.replace(/\.[^.]+$/, "")}_${factor}x.png`,
        data: await upscaleImage(f, factor, sharpen),
      }),
    }), { bytesIn: incoming.reduce((s, f) => s + f.size, 0), errorToast: "Failed to upscale images" });
    if (!result) { setStage("upload"); return; }
    if (result.errors.length) toast.warning(`${result.errors.length} file(s) failed`);
    if (!result.outputs.length) { setStage("upload"); return; }
    setOutputs(result.outputs); setStage("done");
  };

  const reset = () => { setFiles([]); setOutputs([]); setStage("upload"); setProgress(0); };

  return (
    <ToolPageShell
      title="Image Upscaler"
      description="Enlarge images 2x, 3x or 4x with smoothing and sharpening"
      icon={Maximize2}
      colorClass="bg-role-image"
      specs={{ input: "JPG, PNG, WebP", output: "PNG", maxSize: "40 MP output", batch: "20 files" }}
    >
      {stage === "upload" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Upscale factor">
            {[2, 3, 4].map((n) => (
              <Button key={n} type="button" variant={factor === n ? "default" : "outline"} className="min-h-[44px]" aria-pressed={factor === n} onClick={() => setFactor(n)}>
                {n}x
              </Button>
            ))}
            <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
              Sharpen
              <input type="range" min={0} max={1.5} step={0.1} value={sharpen} onChange={(e) => setSharpen(Number(e.target.value))} aria-label="Sharpen amount" />
            </label>
          </div>
          <FileUploadZone accept="image/png,image/jpeg,image/webp" multiple maxFiles={20} onFilesSelected={handleFiles} label="Drop images to upscale" />
        </div>
      )}
      {stage === "processing" && <ProcessingView progress={progress} message={message} />}
      {stage === "done" && outputs.length === 1 && <DownloadResult fileData={outputs[0].data} fileName={outputs[0].name} onReset={reset} />}
      {stage === "done" && outputs.length > 1 && (
        <DownloadZipResult files={outputs} onReset={reset} toolName="Image Upscaler" inputNames={files.map((f) => f.name)} />
      )}
      <FAQSection toolName="Image Upscaler" />
      <RelatedToolsGrid currentToolHref="/image-upscaler" />
    </ToolPageShell>
  );
};

export default ImageUpscaler;
