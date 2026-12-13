import { Presentation } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import ToolShell from "../shell/ToolShell";
import { PagesChoice } from "../shared/NoteControls";
import { ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const DPI: ReadonlyArray<readonly [string, string]> = [["72", "Screen (72 dpi)"], ["150", "Sharp (150 dpi)"], ["300", "Print (300 dpi)"]];

const PdfToPptTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Presentation}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pages: "all", range: "", dpi: 150, picture: "jpg", quality: 0.9 }}
    reorderable={false}
    actionLabel={() => "Convert to PowerPoint"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <PagesChoice o={o} set={set} id="ptp" />
        <ChoiceRow label="Sharpness" value={String(o.dpi)} choices={DPI} onChange={(dpi) => set({ ...o, dpi: Number(dpi) })} />
        <ChoiceRow label="Page pictures" value={o.picture} choices={[["jpg", "JPG (smaller file)"], ["png", "PNG (crisper text)"]]} onChange={(picture) => set({ ...o, picture })} />
        {o.picture === "jpg" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="ptp-q">Quality</Label>
              <span className="text-sm text-muted-foreground">{Math.round(o.quality * 100)}%</span>
            </div>
            <Slider id="ptp-q" aria-label="JPG quality" min={50} max={100} step={5} value={[Math.round(o.quality * 100)]} onValueChange={([v]) => set({ ...o, quality: v / 100 })} />
          </div>
        )}
        <p className="text-sm text-muted-foreground">Each slide holds a picture of its page. The text on it cannot be edited in PowerPoint.</p>
      </div>
    )}
  />
);

export default PdfToPptTool;
