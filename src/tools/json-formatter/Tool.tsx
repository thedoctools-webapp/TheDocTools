import { useMemo, useState } from "react";
import { Braces, ChevronDown, ChevronRight, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import CodeEditor from "@/components/CodeEditor";
import TextToolShell from "../text/TextToolShell";
import { ChoiceRow, LiveStats } from "../shared/TextOptionControls";
import { parseJsonLossless } from "../shared/jsonText";
import config from "./tool.config";
import { DEFAULT_JSON_FORMATTER_OPTIONS, childPath, jsonStats, kindOf, type JsonFormatterOptions } from "./engine";

const PAGE = 100;

/** One row of the tree. Children are only built when the row is open, and long lists are shown 100 at a time. */
function TreeRow({ name, value, path, depth }: { name: string; value: unknown; path: string; depth: number }) {
  const kind = kindOf(value);
  const branch = kind === "object" || kind === "array";
  const [open, setOpen] = useState(depth < 1);
  const [shown, setShown] = useState(PAGE);
  const entries: [string | number, unknown][] = !branch || !open ? [] : kind === "array" ? (value as unknown[]).slice(0, shown).map((child, index) => [index, child]) : Object.entries(value as object).slice(0, shown);
  const size = !branch ? 0 : kind === "array" ? (value as unknown[]).length : Object.keys(value as object).length;
  const summary = kind === "array" ? `list of ${size}` : kind === "object" ? `object with ${size} ${size === 1 ? "key" : "keys"}` : kind === "string" ? JSON.stringify(value) : String(value);
  const copy = async () => {
    try { await navigator.clipboard.writeText(path); toast.success("Path copied"); } catch { toast.error("Clipboard access is unavailable"); }
  };
  return (
    <li>
      <div className="flex min-h-11 items-center gap-1" style={{ paddingLeft: Math.min(depth, 12) * 14 }}>
        {branch ? (
          <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-expanded={open} aria-label={`${open ? "Close" : "Open"} ${path}`} onClick={() => setOpen(!open)}>
            {open ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronRight className="h-4 w-4" aria-hidden="true" />}
          </Button>
        ) : <span className="w-11 shrink-0" aria-hidden="true" />}
        <span className="min-w-0 flex-1 break-all font-mono text-xs text-foreground">
          <span className="font-semibold">{name}</span>
          <span className="text-muted-foreground">: </span>
          <span className={branch ? "text-muted-foreground" : ""}>{summary}</span>
        </span>
        <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={`Copy path ${path}`} onClick={() => void copy()}><Copy className="h-4 w-4" aria-hidden="true" /></Button>
      </div>
      {branch && open && (
        <ul>
          {entries.map(([key, child]) => <TreeRow key={key} name={String(key)} value={child} path={childPath(path, key)} depth={depth + 1} />)}
          {size > shown && <li style={{ paddingLeft: Math.min(depth + 1, 12) * 14 }}><Button type="button" variant="outline" size="sm" className="my-1 min-h-11" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, size - shown)} more of {size}</Button></li>}
        </ul>
      )}
    </li>
  );
}

function FormattedResult({ output }: { output: string }) {
  const [view, setView] = useState<"text" | "tree">("text");
  const parsed = useMemo(() => parseJsonLossless(output), [output]);
  const stats = useMemo(() => jsonStats(parsed), [parsed]);
  return (
    <div className="space-y-3">
      <LiveStats label="About this JSON" entries={[["Values", stats.values.toLocaleString("en-US")], ["Keys", stats.keys.toLocaleString("en-US")], ["Levels deep", stats.depth], ["Lines", output.split("\n").length.toLocaleString("en-US")]]} />
      <ChoiceRow<"text" | "tree"> label="Show as" value={view} choices={[["text", "Formatted text"], ["tree", "Tree"]]} onChange={setView} />
      {view === "text" ? <CodeEditor value={output} readOnly label="Result" language="json" minHeight={160} maxHeight={480} showCopyButton={false} /> : (
        <div className="max-h-[30rem] overflow-auto rounded-md border border-border bg-card p-2" role="region" aria-label="JSON tree" tabIndex={0}>
          <ul><TreeRow name="$" value={parsed} path="$" depth={0} /></ul>
        </div>
      )}
    </div>
  );
}

export default function JsonFormatterTool() {
  return (
    <TextToolShell<JsonFormatterOptions>
      config={config}
      icon={Braces}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_JSON_FORMATTER_OPTIONS}
      actionLabel="Format JSON"
      renderOptions={(options, setOptions) => <ChoiceRow label="Indent with" value={options.indent} choices={[["2", "2 spaces"], ["4", "4 spaces"], ["tab", "Tabs"]]} onChange={(indent) => setOptions({ ...options, indent })} />}
      renderResult={(output) => <FormattedResult output={output} />}
      specs={{ input: "JSON", output: "JSON", maxSize: "5 MB" }}
    />
  );
}
