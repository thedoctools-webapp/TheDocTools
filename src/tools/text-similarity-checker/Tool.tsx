import { GitCompare } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_SIMILARITY_OPTIONS, type SimilarityOptions } from "./engine";

export default function TextSimilarityCheckerTool() {
  return (
    <TextToolShell<SimilarityOptions>
      config={config}
      icon={GitCompare}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_SIMILARITY_OPTIONS}
      actionLabel="Compare texts"
      safetyNotice="This measures how alike the two texts are. It does not search the web and is not a plagiarism check."
      safetyNoticeTone="info"
      renderCustomInput={(options, setOptions) => (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="similarity-first">First text</Label>
            <Textarea id="similarity-first" rows={8} className="font-mono text-sm" spellCheck={false} placeholder="Paste the first text..." value={options.first} onChange={(event) => setOptions({ ...options, first: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="similarity-other">Second text</Label>
            <Textarea id="similarity-other" rows={8} className="font-mono text-sm" spellCheck={false} placeholder="Paste the text to compare with..." value={options.other} onChange={(event) => setOptions({ ...options, other: event.target.value })} />
          </div>
        </div>
      )}
      specs={{ input: "Two texts", output: "Similarity report", maxSize: "1 MB" }}
    />
  );
}
