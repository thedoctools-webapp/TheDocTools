import { useMemo } from "react";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { canonicalTimeZone, deviceTimeZone, formatWall, wallTimeIn } from "../shared/zoneTime";
import config from "./tool.config";
import type { ZoneOptions } from "./engine";

function zoneNames(): string[] {
  const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf;
  try { return ["UTC", ...(supported ? supported("timeZone") : [])]; } catch { return ["UTC"]; }
}

export default function TimeZoneConverterTool() {
  const zones = useMemo(zoneNames, []);
  const defaults = useMemo<ZoneOptions>(() => ({ value: "", from: deviceTimeZone(), to: "UTC" }), []);
  return (
    <TextToolShell<ZoneOptions>
      config={config}
      icon={Clock}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={defaults}
      actionLabel="Convert time"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-3">
          <datalist id="time-zone-names">{zones.map((zone) => <option key={zone} value={zone} />)}</datalist>
          <div className="space-y-1">
            <Label htmlFor="zone-when">Date and time</Label>
            <div className="flex flex-wrap gap-2">
              <Input id="zone-when" className="h-11 min-w-0 flex-1 basis-56 font-mono" autoComplete="off" spellCheck={false} placeholder="2026-12-09 14:30" value={options.value} onChange={(event) => setOptions({ ...options, value: event.target.value })} />
              <Button type="button" variant="outline" className="h-11" onClick={() => setOptions({ ...options, value: formatWall(wallTimeIn(new Date(), canonicalTimeZone(options.from) ?? "UTC"), false) })}>Use current time</Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="zone-from">From time zone</Label>
              <Input id="zone-from" list="time-zone-names" className="h-11 font-mono" autoComplete="off" spellCheck={false} placeholder="Europe/London" value={options.from} onChange={(event) => setOptions({ ...options, from: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="zone-to">To time zone</Label>
              <Input id="zone-to" list="time-zone-names" className="h-11 font-mono" autoComplete="off" spellCheck={false} placeholder="Asia/Tokyo" value={options.to} onChange={(event) => setOptions({ ...options, to: event.target.value })} />
            </div>
          </div>
        </div>
      )}
      specs={{ input: "Date, time and two zones", output: "Conversion" }}
    />
  );
}
