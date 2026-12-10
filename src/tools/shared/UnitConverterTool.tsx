import type { LucideIcon } from "lucide-react";
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import type { ToolConfig } from "../types";
import { UNIT_KINDS, UNIT_TABLES, defaultUnitOptions, type UnitKind, type UnitOptions } from "./unitConvert";

const SELECT_CLASS = "h-11 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

interface UnitConverterToolProps { config: ToolConfig; icon: LucideIcon; colorClass: string; kind: UnitKind; chooseKind?: boolean }

/** One page for every unit converter address; `chooseKind` adds the "what to convert" choice for the general converter. */
export default function UnitConverterTool({ config, icon, colorClass, kind, chooseKind = false }: UnitConverterToolProps) {
  const id = config.slug;
  return (
    <TextToolShell<UnitOptions>
      config={config}
      icon={icon}
      colorClass={colorClass}
      loadEngine={() => import("./unitConvert")}
      defaultOptions={defaultUnitOptions(kind)}
      actionLabel="Convert"
      renderCustomInput={(options, setOptions) => {
        const units = UNIT_TABLES[options.kind].units;
        return (
          <div className="grid gap-3 sm:grid-cols-2">
            {chooseKind && (
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor={`${id}-kind`}>What to convert</Label>
                <select id={`${id}-kind`} className={SELECT_CLASS} value={options.kind} onChange={(event) => setOptions({ ...defaultUnitOptions(event.target.value as UnitKind), value: options.value })}>
                  {UNIT_KINDS.map((entry) => <option key={entry} value={entry}>{UNIT_TABLES[entry].label}</option>)}
                </select>
              </div>
            )}
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor={`${id}-value`}>Value</Label>
              <Input id={`${id}-value`} inputMode="decimal" autoComplete="off" className="h-11 font-mono" value={options.value} onChange={(event) => setOptions({ ...options, value: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${id}-from`}>From</Label>
              <select id={`${id}-from`} className={SELECT_CLASS} value={options.from} onChange={(event) => setOptions({ ...options, from: event.target.value })}>
                {units.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} ({entry.id})</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${id}-to`}>To</Label>
              <select id={`${id}-to`} className={SELECT_CLASS} value={options.to} onChange={(event) => setOptions({ ...options, to: event.target.value })}>
                {units.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} ({entry.id})</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setOptions({ ...options, from: options.to, to: options.from })}>
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" /> Swap units
              </Button>
            </div>
          </div>
        );
      }}
      specs={{ input: "A value and two units", output: "Conversion" }}
    />
  );
}
