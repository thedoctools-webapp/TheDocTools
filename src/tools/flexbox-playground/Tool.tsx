import { useState } from "react";
import { LayoutGrid } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceRow, NumberField, SelectField, TextField } from "../shared/TextOptionControls";
import { CssStage, declStyle } from "../shared/CssPreview";
import config from "./tool.config";
import { DEFAULT_FLEX_ITEM, DEFAULT_FLEX_OPTIONS, FLEX_ALIGN, FLEX_ALIGN_CONTENT, FLEX_ALIGN_SELF, FLEX_DIRECTIONS, FLEX_JUSTIFY, FLEX_WRAPS, MAX_FLEX_ITEMS, flexContainer, flexCount, flexItem, type FlexItem, type FlexOptions } from "./engine";

const choices = (values: ReadonlyArray<string>) => values.map((value) => [value, value] as const);

function FlexControls({ options, setOptions }: { options: FlexOptions; setOptions: (options: FlexOptions) => void }) {
  const [selected, setSelected] = useState(0);
  const count = Number.isInteger(options.count) && options.count >= 1 && options.count <= MAX_FLEX_ITEMS ? options.count : 1;
  const index = Math.min(selected, count - 1);
  const item = { ...DEFAULT_FLEX_ITEM, ...options.items[index] };
  const setItem = (change: Partial<FlexItem>) => {
    const items = Array.from({ length: Math.max(options.items.length, index + 1) }, (_, at) => ({ ...DEFAULT_FLEX_ITEM, ...options.items[at] }));
    items[index] = { ...items[index], ...change };
    setOptions({ ...options, items });
  };
  return (
    <div className="space-y-4">
      <ChoiceRow label="Direction" value={options.direction} choices={choices(FLEX_DIRECTIONS)} onChange={(direction) => setOptions({ ...options, direction })} />
      <ChoiceRow label="Wrap" value={options.wrap} choices={choices(FLEX_WRAPS)} onChange={(wrap) => setOptions({ ...options, wrap })} />
      <ChoiceRow label="Justify content" value={options.justify} choices={choices(FLEX_JUSTIFY)} onChange={(justify) => setOptions({ ...options, justify })} />
      <ChoiceRow label="Align items" value={options.align} choices={choices(FLEX_ALIGN)} onChange={(align) => setOptions({ ...options, align })} />
      {options.wrap !== "nowrap" && <ChoiceRow label="Align content" value={options.alignContent} choices={choices(FLEX_ALIGN_CONTENT)} onChange={(alignContent) => setOptions({ ...options, alignContent })} />}
      <div className="flex flex-wrap gap-3">
        <NumberField id="flex-gap" label="Gap in px (0 to 200)" value={options.gap} min={0} max={200} onChange={(gap) => setOptions({ ...options, gap })} />
        <NumberField id="flex-count" label={`Items (1 to ${MAX_FLEX_ITEMS})`} value={options.count} min={1} max={MAX_FLEX_ITEMS} onChange={(next) => setOptions({ ...options, count: next })} />
      </div>
      <CssStage label="Preview of the flex layout" make={() => ({ container: declStyle(flexContainer(options)), items: Array.from({ length: flexCount(options) }, (_, at) => declStyle(flexItem(options, at))) })}>
        {({ container, items }) => (
          <div className="min-h-64 rounded-md border border-dashed border-border bg-card p-2" style={container}>
            {items.map((style, at) => (
              <button key={at} type="button" aria-pressed={at === index} aria-label={`Item ${at + 1}`} onClick={() => setSelected(at)} className={`flex min-h-11 min-w-11 items-center justify-center rounded-md border px-4 py-3 text-sm font-semibold ${at === index ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted text-foreground"}`} style={style}>{at + 1}</button>
            ))}
          </div>
        )}
      </CssStage>
      <fieldset className="space-y-3 rounded-md border border-border p-3">
        <legend className="px-1 text-sm font-medium text-foreground">Adjust one item</legend>
        <SelectField id="flex-item" label="Item to adjust" value={String(index)} choices={Array.from({ length: count }, (_, at) => [String(at), `Item ${at + 1}`] as const)} onChange={(value) => setSelected(Number(value))} />
        <div className="flex flex-wrap gap-3">
          <NumberField id="flex-grow" label="Grow (0 to 100)" value={item.grow} min={0} max={100} step={0.5} onChange={(grow) => setItem({ grow })} />
          <NumberField id="flex-shrink" label="Shrink (0 to 100)" value={item.shrink} min={0} max={100} step={0.5} onChange={(shrink) => setItem({ shrink })} />
          <NumberField id="flex-order" label="Order (-100 to 100)" value={item.order} min={-100} max={100} onChange={(order) => setItem({ order })} />
          <TextField id="flex-basis" label="Basis (auto or a size)" value={item.basis} onChange={(basis) => setItem({ basis })} />
        </div>
        <ChoiceRow label="Align self" value={item.alignSelf} choices={choices(FLEX_ALIGN_SELF)} onChange={(alignSelf) => setItem({ alignSelf })} />
      </fieldset>
    </div>
  );
}

export default function FlexboxPlaygroundTool() {
  return (
    <TextToolShell<FlexOptions> config={config} icon={LayoutGrid} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_FLEX_OPTIONS} actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => <FlexControls options={options} setOptions={setOptions} />} specs={{ input: "Settings", output: "CSS code" }} />
  );
}
