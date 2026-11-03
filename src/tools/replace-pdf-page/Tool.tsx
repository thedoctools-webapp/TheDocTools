import { useId } from "react";
import { Replace } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePdfPageCount } from "../shared/PagePicker";
import config from "./tool.config";
import { planReplace, type ReplaceOptions } from "./engine";

function Options({ o, set, files }: { o: ReplaceOptions; set: (o: ReplaceOptions) => void; files: File[] }) {
  const id = useId();
  const hintId = useId();
  const total = usePdfPageCount(files[0]);
  if (files.length < 2) {
    return <p className="text-sm text-muted-foreground">Now add the PDF with the new pages.</p>;
  }
  const plan = total ? planReplace(o.pages, total) : null;
  return (
    <div className="space-y-3">
      <p className="text-sm text-foreground">
        Pages in <strong>{files[0].name}</strong> are replaced with every page of <strong>{files[1].name}</strong>.
      </p>
      <div className="space-y-1">
        <Label htmlFor={id}>Page or pages to replace</Label>
        <Input id={id} className="min-h-11" value={o.pages} placeholder="For example 3 or 3-5" aria-describedby={hintId}
          onChange={(e) => set({ pages: e.target.value })} />
      </div>
      <p id={hintId} role="status" className={`text-sm ${typeof plan === "string" ? "text-destructive" : "text-muted-foreground"}`}>
        {total === null ? "Reading pages..." : total === 0 ? `"${files[0].name}" could not be read.`
          : typeof plan === "string" ? plan : `Your PDF has ${total} pages.`}
      </p>
    </div>
  );
}

const ReplacePdfPageTool = () => (
  <ToolShell<ReplaceOptions>
    config={config}
    icon={Replace}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pages: "1" }}
    actionLabel={() => "Replace pages"}
    renderOptions={(o, set, files) => <Options o={o} set={set} files={files} />}
  />
);

export default ReplacePdfPageTool;
