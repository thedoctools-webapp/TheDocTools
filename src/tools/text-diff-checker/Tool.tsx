import { useEffect, useState } from "react";
import { GitCompare } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, ChoiceRow, NumberField } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_OPTIONS, MAX_CONTEXT, changeSummary, type DiffMode, type DiffOptions, type WordPart } from "./engine";

/** A unified diff with each line marked by its leading + or - as well as by colour. */
function LineDiffView({ patch }: { patch: string }) {
  const lines = patch.replace(/\n$/, "").split("\n");
  if (!patch.startsWith("--- ")) return <p className="rounded-md border border-border bg-muted p-3 text-sm text-foreground">{patch}</p>;
  const added = lines.filter((line) => line.startsWith("+") && !line.startsWith("+++ ")).length;
  const removed = lines.filter((line) => line.startsWith("-") && !line.startsWith("--- ")).length;
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground" data-testid="diff-summary">{changeSummary(added, removed, "line")}</p>
      <div className="max-h-[28rem] overflow-auto rounded-md border border-border bg-card" tabIndex={0} role="region" aria-label="Line differences">
        <pre className="min-w-max p-0 font-mono text-xs leading-5">
          {lines.map((line, index) => {
            const header = index < 2;
            const tone = header ? "text-muted-foreground" : line.startsWith("@@") ? "bg-muted text-muted-foreground" : line.startsWith("+") ? "bg-accent/15 text-foreground" : line.startsWith("-") ? "bg-destructive/15 text-foreground" : line.startsWith("\\") ? "italic text-muted-foreground" : "text-foreground";
            return <div key={index} className={`px-3 ${tone}`}>{line === "" ? " " : line}</div>;
          })}
        </pre>
      </div>
    </div>
  );
}

/** The word comparison: removed words are struck through and added words underlined, so the marks do not depend on colour. */
function WordDiffView({ options, fallback }: { options: DiffOptions; fallback: string }) {
  const [parts, setParts] = useState<WordPart[] | null>(null);
  useEffect(() => {
    let live = true;
    import("./engine")
      .then((engine) => engine.compareWords(options.first, options.other, options))
      .then((found) => { if (live) setParts(found); })
      .catch(() => { if (live) setParts(null); });
    return () => { live = false; };
  }, [options]);
  if (!parts || parts.every((part) => part.kind === "same")) return <p className="whitespace-pre-wrap rounded-md border border-border bg-muted p-3 text-sm text-foreground">{fallback}</p>;
  const added = parts.filter((part) => part.kind === "added").length;
  const removed = parts.filter((part) => part.kind === "removed").length;
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground" data-testid="diff-summary">{changeSummary(added, removed, "word part")}</p>
      <div className="max-h-[28rem] overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-card p-3 text-sm leading-6 text-foreground" tabIndex={0} role="region" aria-label="Word differences">
        {parts.map((part, index) => part.kind === "added"
          ? <ins key={index} className="rounded-sm bg-accent/20 underline decoration-2">{part.text}</ins>
          : part.kind === "removed"
            ? <del key={index} className="rounded-sm bg-destructive/20 line-through">{part.text}</del>
            : <span key={index}>{part.text}</span>)}
      </div>
      <p className="text-xs text-muted-foreground">Struck through: only in the original. Underlined: only in the changed text. The copy and download mark them as [-removed-] and {"{+added+}"}.</p>
    </div>
  );
}

export default function TextDiffCheckerTool() {
  return (
    <TextToolShell<DiffOptions>
      config={config}
      icon={GitCompare}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_OPTIONS}
      actionLabel="Compare texts"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="diff-first">Original text</Label>
              <Textarea id="diff-first" rows={10} className="font-mono text-sm" spellCheck={false} placeholder="Paste the original text..." value={options.first} onChange={(event) => setOptions({ ...options, first: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="diff-other">Changed text</Label>
              <Textarea id="diff-other" rows={10} className="font-mono text-sm" spellCheck={false} placeholder="Paste the changed text..." value={options.other} onChange={(event) => setOptions({ ...options, other: event.target.value })} />
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
            <ChoiceRow<DiffMode> label="Compare by" value={options.mode} choices={[["lines", "Lines"], ["words", "Words"]]} onChange={(mode) => setOptions({ ...options, mode })} />
            {options.mode === "lines" && <NumberField id="diff-context" label="Unchanged lines shown around a change" value={options.context} min={0} max={MAX_CONTEXT} onChange={(context) => setOptions({ ...options, context })} />}
          </div>
          <div className="flex flex-wrap gap-x-6">
            <CheckOption label="Ignore letter case" checked={options.ignoreCase} onChange={(ignoreCase) => setOptions({ ...options, ignoreCase })} />
            <CheckOption label={options.mode === "lines" ? "Ignore spaces at the start and end of lines" : "Ignore differences in spacing"} checked={options.ignoreSpace} onChange={(ignoreSpace) => setOptions({ ...options, ignoreSpace })} />
          </div>
        </div>
      )}
      renderResult={(output, options) => (options.mode === "words" ? <WordDiffView options={options} fallback={output} /> : <LineDiffView patch={output} />)}
      specs={{ input: "Two texts", output: "Marked differences", maxSize: "1 MB each" }}
    />
  );
}
