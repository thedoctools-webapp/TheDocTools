import { BookOpen } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import config from "./tool.config";
import type { BookletLayout, BookletOptions } from "./engine";

const LAYOUTS: { v: BookletLayout; label: string; hint: string }[] = [
  { v: "sheets", label: "2 pages per sheet", hint: "Ready to print on any printer. Print both sides, flip on the short edge, fold and staple." },
  { v: "order", label: "Page order only", hint: "One page per side in booklet order. Use this if your printer has its own booklet setting." },
];

function Options({ o, set }: { o: BookletOptions; set: (o: BookletOptions) => void }) {
  const cur = o.layout ?? "sheets";
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm text-foreground">Layout</legend>
      <div className="flex flex-wrap gap-2">
        {LAYOUTS.map((l) => (
          <Button key={l.v} type="button" className="min-h-11" aria-pressed={cur === l.v}
            variant={cur === l.v ? "default" : "outline"} onClick={() => set({ ...o, layout: l.v })}>
            {l.label}
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{LAYOUTS.find((l) => l.v === cur)?.hint}</p>
    </fieldset>
  );
}

const PdfBookletCreatorTool = () => (
  <ToolShell<BookletOptions>
    config={config}
    icon={BookOpen}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ layout: "sheets" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Make ${n} booklets` : "Make booklet")}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

export default PdfBookletCreatorTool;
