import { useId } from "react";
import { Copy } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePdfPageCount } from "../shared/PagePicker";
import config from "./tool.config";
import { MAX_COPIES, planDuplicate, type DuplicateOptions } from "./engine";

function Options({ o, set, file }: { o: DuplicateOptions; set: (o: DuplicateOptions) => void; file?: File }) {
  const pagesId = useId();
  const copiesId = useId();
  const hintId = useId();
  const total = usePdfPageCount(file);
  const plan = total ? planDuplicate(o, total) : null;
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <Label htmlFor={pagesId}>Pages to copy</Label>
        <Input id={pagesId} className="min-h-11" value={o.pages} placeholder="For example 1, 3, 5-7" aria-describedby={hintId}
          onChange={(e) => set({ ...o, pages: e.target.value })} />
      </div>
      <div className="space-y-1">
        <Label htmlFor={copiesId}>Copies of each page (including the original)</Label>
        <Input id={copiesId} className="min-h-11" type="number" inputMode="numeric" min={2} max={MAX_COPIES} value={Number.isNaN(o.copies) ? "" : o.copies}
          aria-describedby={hintId} onChange={(e) => set({ ...o, copies: e.target.valueAsNumber })} />
      </div>
      <p id={hintId} role="status" className={`text-sm ${typeof plan === "string" ? "text-destructive" : "text-muted-foreground"}`}>
        {total === null ? "Reading pages..." : total === 0 ? "Pages could not be read. The file may be damaged or password protected."
          : typeof plan === "string" ? plan : `${total} pages now | ${plan?.length} after copying`}
      </p>
    </div>
  );
}

const DuplicatePdfPagesTool = () => (
  <ToolShell<DuplicateOptions>
    config={config}
    icon={Copy}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pages: "1", copies: 2 }}
    reorderable={false}
    actionLabel={() => "Duplicate pages"}
    renderOptions={(o, set, files) => <Options o={o} set={set} file={files[0]} />}
  />
);

export default DuplicatePdfPagesTool;
