import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** A generated SVG shown as a picture (an image never runs scripts), with a PNG copy of the same pixel size. */
export function CodePictureResult({ svg, alt, pngName, note }: { svg: string; alt: string; pngName: string; note?: string }) {
  const [busy, setBusy] = useState(false);
  const savePngCopy = async () => {
    setBusy(true);
    try {
      const { svgToPng, savePng } = await import("./svgToPng");
      savePng(await svgToPng(svg), pngName);
    } catch {
      toast.error("The PNG could not be made in this browser. The SVG download still works.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      <div className="flex justify-center overflow-x-auto rounded-md border border-border bg-muted p-4">
        <img alt={alt} className="max-h-80 max-w-full" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} />
      </div>
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      <Button variant="outline" onClick={() => void savePngCopy()} disabled={busy}><Download className="h-4 w-4" aria-hidden="true" /> {busy ? "Making PNG..." : "Download PNG"}</Button>
    </div>
  );
}
