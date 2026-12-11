import { useEffect, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { CssStage } from "../shared/CssPreview";
import config from "./tool.config";
import { DEFAULT_FILTER_OPTIONS, FILTERS, FILTER_PRESETS, filterValue, type FilterOptions } from "./engine";

/** The built-in sample is drawn here, so nothing is fetched from another site. */
function SampleScene() {
  return (
    <svg viewBox="0 0 320 200" className="block w-full" aria-hidden="true">
      <defs><linearGradient id="filter-sample-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b82f6" /><stop offset="1" stopColor="#fde68a" /></linearGradient></defs>
      <rect width="320" height="200" fill="url(#filter-sample-sky)" />
      <circle cx="250" cy="55" r="26" fill="#f97316" />
      <path d="M0 150 L70 70 L130 130 L190 50 L320 160 L320 200 L0 200 Z" fill="#166534" />
      <path d="M0 170 L90 120 L170 165 L240 125 L320 175 L320 200 L0 200 Z" fill="#15803d" />
      <rect x="40" y="150" width="34" height="30" fill="#b91c1c" /><path d="M34 150 L57 130 L80 150 Z" fill="#7f1d1d" />
    </svg>
  );
}

function FilterSample({ filter }: { filter: string }) {
  const [own, setOwn] = useState<string | null>(null);
  useEffect(() => () => { if (own) URL.revokeObjectURL(own); }, [own]);
  return (
    <div className="space-y-3">
      <div className="mx-auto max-w-md overflow-hidden rounded-md border border-border bg-card" style={{ filter }}>
        {own ? <img src={own} alt="Your picture with the filter applied" className="block w-full" /> : <SampleScene />}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="filter-own-picture">Try on your own picture (stays on this device)</Label>
          <input id="filter-own-picture" type="file" accept="image/*" className="block min-h-11 text-sm text-foreground file:mr-3 file:min-h-11 file:rounded-md file:border file:border-border file:bg-card file:px-3 file:text-sm file:text-foreground" onChange={(event) => { const file = event.target.files?.[0]; if (file) setOwn(URL.createObjectURL(file)); }} />
        </div>
        {own && <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => setOwn(null)}>Back to the sample</Button>}
      </div>
    </div>
  );
}

export default function CssFilterGeneratorTool() {
  return (
    <TextToolShell<FilterOptions> config={config} icon={SlidersHorizontal} colorClass="bg-role-dev" loadEngine={() => import("./engine")} defaultOptions={DEFAULT_FILTER_OPTIONS} actionLabel="Generate CSS"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Starting points">
            {FILTER_PRESETS.map(([name, preset]) => <Button key={name} type="button" size="sm" variant="outline" className="min-h-11" onClick={() => setOptions({ ...DEFAULT_FILTER_OPTIONS, ...preset })}>{name}</Button>)}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {FILTERS.map((filter) => <NumberField key={filter.key} id={`filter-${filter.key}`} label={filter.label} value={options[filter.key]} min={filter.min} max={filter.max} step={filter.key === "blur" ? 0.5 : undefined} onChange={(value) => setOptions({ ...options, [filter.key]: value })} />)}
          </div>
          <CssStage label="Preview of the filter" make={() => filterValue(options)}>{(filter) => <FilterSample filter={filter} />}</CssStage>
        </div>
      )}
      specs={{ input: "Settings", output: "CSS code" }} />
  );
}
