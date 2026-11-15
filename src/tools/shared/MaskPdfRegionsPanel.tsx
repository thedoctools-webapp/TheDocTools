import { useId } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePdfPageCount } from "./PagePicker";
import type { MaskPdfRegionsOptions, MaskRegion } from "./maskPdfRegions";

export default function MaskPdfRegionsPanel({ file, options, setOptions, noun }: {
  file: File;
  options: MaskPdfRegionsOptions;
  setOptions: (options: MaskPdfRegionsOptions) => void;
  noun: string;
}) {
  const pageCount = usePdfPageCount(file);
  const ids = useId();
  const update = (index: number, patch: Partial<MaskRegion>) => setOptions({
    regions: options.regions.map((region, regionIndex) => regionIndex === index ? { ...region, ...patch } : region),
  });
  return (
    <div className="space-y-4">
      {pageCount === null && <p className="text-sm text-muted-foreground" role="status">Reading PDF pages...</p>}
      {pageCount === 0 && <p className="text-sm text-destructive" role="alert">The PDF pages could not be read. If it is password-protected, unlock it first.</p>}
      <p className="text-sm text-muted-foreground">Select regions by page and visible-page coordinates in PDF points, starting at the lower-left corner. Selected regions are covered with white. Every page is flattened to an image, so text and page elements will no longer be selectable or searchable.</p>
      {options.regions.length === 0 && <p className="text-sm font-medium text-warning" role="status">Add a region to continue. This tool does not detect {noun} automatically.</p>}
      <ol className="space-y-3" aria-label={`Selected ${noun} regions`}>
        {options.regions.map((region, index) => (
          <li key={`${ids}-${index}`} className="space-y-3 rounded-md border border-border p-4">
            <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Region {index + 1}</h3><Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Remove region ${index + 1}`} onClick={() => setOptions({ regions: options.regions.filter((_, item) => item !== index) })}><X className="h-4 w-4" aria-hidden="true" /></Button></div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {([
                ["page", "Page", 1], ["x", "X position", 0], ["y", "Y position", 0], ["width", "Width", 144], ["height", "Height", 36],
              ] as const).map(([key, label, minimum]) => (
                <div key={key} className="space-y-2"><Label htmlFor={`${ids}-${index}-${key}`}>{label}</Label><Input id={`${ids}-${index}-${key}`} type="number" min={minimum} max={key === "page" ? pageCount ?? undefined : undefined} step={1} inputMode="numeric" value={region[key]} onChange={(event) => update(index, { [key]: Number(event.target.value) })} className="min-h-11" /></div>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <Button type="button" variant="outline" className="min-h-11" disabled={options.regions.length >= 100 || pageCount === 0} onClick={() => setOptions({ regions: [...options.regions, { page: 1, x: 0, y: 0, width: 144, height: 36 }] })}><Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Add {noun} region</Button>
    </div>
  );
}