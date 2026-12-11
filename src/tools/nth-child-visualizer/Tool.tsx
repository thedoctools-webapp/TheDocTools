import { ListOrdered } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import { ChoiceRow, NumberField, TextField } from "../shared/TextOptionControls";
import { CssStage } from "../shared/CssPreview";
import config from "./tool.config";
import { DEFAULT_NTH_OPTIONS, NTH_EXAMPLES, NTH_KIND_CHOICES, describeNth, nthPositions, parseNth, type NthOptions } from "./engine";

export default function NthChildVisualizerTool() {
  return (
    <TextToolShell<NthOptions> config={config} icon={ListOrdered} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_NTH_OPTIONS} actionLabel="Generate selector"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <TextField id="nth-formula" label="Formula" value={options.formula} placeholder="2n+1" onChange={(formula) => setOptions({ ...options, formula })} />
            <NumberField id="nth-count" label="Sample items (1 to 200)" value={options.count} min={1} max={200} onChange={(count) => setOptions({ ...options, count })} />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Example formulas">
            {NTH_EXAMPLES.map((example) => <Button key={example} type="button" size="sm" variant="outline" className="min-h-11 font-mono" onClick={() => setOptions({ ...options, formula: example })}>{example}</Button>)}
          </div>
          <ChoiceRow label="Selector" value={options.kind} choices={NTH_KIND_CHOICES} onChange={(kind) => setOptions({ ...options, kind })} />
          <CssStage label="Which items match" make={() => ({ matched: new Set(nthPositions(options)), words: describeNth(parseNth(options.formula), options.kind.includes("last")), count: options.count })}>
            {({ matched, words, count }) => (
              <div className="space-y-3">
                <p className="text-sm text-foreground" aria-live="polite">{words} {matched.size} of {count} sample item{count === 1 ? "" : "s"} match.</p>
                <ol className="grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-10">
                  {Array.from({ length: count }, (_, index) => {
                    const hit = matched.has(index + 1);
                    return <li key={index} className={`flex aspect-square items-center justify-center rounded-md border text-sm font-semibold ${hit ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground"}`}>{index + 1}<span className="sr-only">{hit ? " matches" : " does not match"}</span></li>;
                  })}
                </ol>
              </div>
            )}
          </CssStage>
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }} />
  );
}
