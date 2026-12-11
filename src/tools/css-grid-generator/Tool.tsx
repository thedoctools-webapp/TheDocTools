import { Grid3X3, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import TextToolShell from "../text/TextToolShell";
import { ChoiceRow, NumberField, TextField } from "../shared/TextOptionControls";
import { CssStage, declStyle } from "../shared/CssPreview";
import config from "./tool.config";
import { DEFAULT_GRID_OPTIONS, GRID_PLACE, GRID_PRESETS, MAX_GRID_TRACKS, gridAreaNames, gridContainer, type GridOptions } from "./engine";

const PLACE = GRID_PLACE.map((value) => [value, value] as const);

function Tracks({ kind, list, onChange }: { kind: "Column" | "Row"; list: string[]; onChange: (list: string[]) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-foreground">{kind}s</legend>
      <ul className="flex flex-wrap gap-3">
        {list.map((value, index) => (
          <li key={index} className="flex items-end gap-1">
            <TextField id={`grid-${kind.toLowerCase()}-${index + 1}`} label={`${kind} ${index + 1}`} className="w-28" value={value} onChange={(next) => onChange(list.map((old, at) => (at === index ? next : old)))} />
            {list.length > 1 && <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Remove ${kind.toLowerCase()} ${index + 1}`} onClick={() => onChange(list.filter((_, at) => at !== index))}><Trash2 className="h-4 w-4" /></Button>}
          </li>
        ))}
      </ul>
      {list.length < MAX_GRID_TRACKS && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => onChange([...list, kind === "Column" ? "1fr" : "100px"])}><Plus className="h-4 w-4" aria-hidden="true" /> Add {kind.toLowerCase()}</Button>}
    </fieldset>
  );
}

export default function CssGridGeneratorTool() {
  return (
    <TextToolShell<GridOptions> config={config} icon={Grid3X3} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_GRID_OPTIONS} actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Ready layouts">
            {GRID_PRESETS.map(([name, preset]) => <Button key={name} type="button" size="sm" variant="outline" className="min-h-11" onClick={() => setOptions({ ...options, ...preset })}>{name}</Button>)}
          </div>
          <Tracks kind="Column" list={options.columns} onChange={(columns) => setOptions({ ...options, columns })} />
          <Tracks kind="Row" list={options.rows} onChange={(rows) => setOptions({ ...options, rows })} />
          <p className="text-xs text-muted-foreground">Sizes: 200px, 20%, 1fr, auto, min-content, max-content, minmax(100px, 1fr) or fit-content(300px).</p>
          <div className="flex flex-wrap gap-3">
            <NumberField id="grid-row-gap" label="Row gap in px (0 to 200)" value={options.rowGap} min={0} max={200} onChange={(rowGap) => setOptions({ ...options, rowGap })} />
            <NumberField id="grid-column-gap" label="Column gap in px (0 to 200)" value={options.columnGap} min={0} max={200} onChange={(columnGap) => setOptions({ ...options, columnGap })} />
          </div>
          <ChoiceRow label="Justify items" value={options.justifyItems} choices={PLACE} onChange={(justifyItems) => setOptions({ ...options, justifyItems })} />
          <ChoiceRow label="Align items" value={options.alignItems} choices={PLACE} onChange={(alignItems) => setOptions({ ...options, alignItems })} />
          <div className="space-y-1">
            <Label htmlFor="grid-areas">Area map (optional)</Label>
            <Textarea id="grid-areas" className="max-w-xl font-mono" rows={4} spellCheck={false} autoCapitalize="none" placeholder={"header header\nnav main"} value={options.areas} onChange={(event) => setOptions({ ...options, areas: event.target.value })} />
            <p className="text-xs text-muted-foreground">One line per row, one name per column. Repeat a name to stretch an area; use a dot for an empty cell.</p>
          </div>
          <CssStage label="Preview of the grid" make={() => ({ container: declStyle(gridContainer(options, true)), names: gridAreaNames(options), cells: options.columns.length * options.rows.length })}>
            {({ container, names, cells }) => (
              <div className="min-h-64 rounded-md border border-dashed border-border bg-card p-2" style={container}>
                {names.length > 0
                  ? names.map((name) => <div key={name} className="flex min-h-10 min-w-10 items-center justify-center rounded-md border border-border bg-muted p-2 text-center text-sm font-semibold text-foreground" style={{ gridArea: name }}>{name}</div>)
                  : Array.from({ length: cells }, (_, at) => <div key={at} className="flex min-h-10 min-w-10 items-center justify-center rounded-md border border-border bg-muted p-2 text-sm font-semibold text-foreground">{at + 1}</div>)}
              </div>
            )}
          </CssStage>
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }} />
  );
}
