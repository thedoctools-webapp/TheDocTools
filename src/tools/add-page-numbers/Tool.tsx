import { useId } from "react";
import { Hash } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import config from "./tool.config";
import { formatLabel, type NumberFormat, type NumberPosition, type PageNumberOptions } from "./engine";

const POSITIONS: { value: NumberPosition; label: string }[] = [
  { value: "top-left", label: "Top left" },
  { value: "top-center", label: "Top center" },
  { value: "top-right", label: "Top right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "bottom-center", label: "Bottom center" },
  { value: "bottom-right", label: "Bottom right" },
];
const FORMATS: NumberFormat[] = ["n", "page-n", "n-of-total"];

function Options({ o, set }: { o: PageNumberOptions; set: (o: PageNumberOptions) => void }) {
  const startId = useId();
  return (
    <div className="space-y-4">
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Position</legend>
        <div className="grid grid-cols-3 gap-2">
          {POSITIONS.map((p) => (
            <Button key={p.value} type="button" className="min-h-11 px-2 text-xs sm:text-sm" aria-pressed={o.position === p.value}
              variant={o.position === p.value ? "default" : "outline"} onClick={() => set({ ...o, position: p.value })}>
              {p.label}
            </Button>
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Style</legend>
        <div className="flex flex-wrap gap-2">
          {FORMATS.map((f) => (
            <Button key={f} type="button" className="min-h-11" aria-pressed={(o.format ?? "n") === f}
              variant={(o.format ?? "n") === f ? "default" : "outline"} onClick={() => set({ ...o, format: f })}>
              {formatLabel(f, 3, 12)}
            </Button>
          ))}
        </div>
      </fieldset>
      <div className="space-y-1">
        <Label htmlFor={startId}>First number</Label>
        <Input id={startId} type="number" inputMode="numeric" min={0} className="min-h-11 w-28" value={o.startAt ?? 1}
          onChange={(e) => set({ ...o, startAt: Number(e.target.value) })} />
      </div>
    </div>
  );
}

const AddPageNumbersTool = () => (
  <ToolShell<PageNumberOptions>
    config={config}
    icon={Hash}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ position: "bottom-center", format: "n", startAt: 1 }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Add numbers to ${n} PDFs` : "Add page numbers")}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

export default AddPageNumbersTool;
