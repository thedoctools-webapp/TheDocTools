import { Shuffle } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import config from "./tool.config";
import type { ShuffleOptions } from "./engine";

function Options({ o, set }: { o: ShuffleOptions; set: (o: ShuffleOptions) => void }) {
  return (
    <div className="space-y-4">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <Label htmlFor="shuffle-keep-first">Keep first page in place</Label>
        <Switch id="shuffle-keep-first" checked={!!o.keepFirst} onCheckedChange={(v) => set({ ...o, keepFirst: v })} />
      </div>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <Label htmlFor="shuffle-keep-last">Keep last page in place</Label>
        <Switch id="shuffle-keep-last" checked={!!o.keepLast} onCheckedChange={(v) => set({ ...o, keepLast: v })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="shuffle-seed">Shuffle number (optional)</Label>
        <Input
          id="shuffle-seed"
          inputMode="numeric"
          className="min-h-11"
          placeholder="Leave empty for a new order each time"
          value={o.seed ?? ""}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 9);
            set({ ...o, seed: v ? Number(v) : null });
          }}
        />
        <p className="text-sm text-muted-foreground">Each result shows its shuffle number. Enter it here to repeat the same order.</p>
      </div>
    </div>
  );
}

const PdfPageShuffleTool = () => (
  <ToolShell<ShuffleOptions>
    config={config}
    icon={Shuffle}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ seed: null, keepFirst: false, keepLast: false }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Shuffle ${n} PDFs` : "Shuffle pages")}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

export default PdfPageShuffleTool;
