import { useId } from "react";
import { FilePlus } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePdfPageCount } from "../shared/PagePicker";
import config from "./tool.config";
import { planInsert, type InsertOptions } from "./engine";

function Options({ o, set, files }: { o: InsertOptions; set: (o: InsertOptions) => void; files: File[] }) {
  const id = useId();
  const hintId = useId();
  const total = usePdfPageCount(files[0]);
  if (files.length < 2) {
    return <p className="text-sm text-muted-foreground">Now add the PDF with the pages to put in.</p>;
  }
  const plan = total ? planInsert(o.after, total) : null;
  return (
    <div className="space-y-3">
      <p className="text-sm text-foreground">
        Adding every page of <strong>{files[1].name}</strong> into <strong>{files[0].name}</strong>.
      </p>
      <div className="space-y-1">
        <Label htmlFor={id}>Add after page</Label>
        <Input id={id} className="min-h-11" type="number" inputMode="numeric" min={0} max={total || undefined}
          value={Number.isNaN(o.after) ? "" : o.after} aria-describedby={hintId}
          onChange={(e) => set({ after: e.target.valueAsNumber })} />
      </div>
      <p id={hintId} role="status" className={`text-sm ${typeof plan === "string" ? "text-destructive" : "text-muted-foreground"}`}>
        {total === null ? "Reading pages..." : total === 0 ? `"${files[0].name}" could not be read.`
          : typeof plan === "string" ? plan : `0 adds them at the start, ${total} at the end.`}
      </p>
    </div>
  );
}

const InsertPagePdfTool = () => (
  <ToolShell<InsertOptions>
    config={config}
    icon={FilePlus}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ after: 1 }}
    actionLabel={() => "Insert pages"}
    renderOptions={(o, set, files) => <Options o={o} set={set} files={files} />}
  />
);

export default InsertPagePdfTool;
