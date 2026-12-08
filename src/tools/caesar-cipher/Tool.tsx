import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import type { CaesarOptions } from "./engine";
import config from "./tool.config";

export default function CaesarCipherTool() {
  return (
    <TextToolShell<CaesarOptions>
      config={config}
      icon={KeyRound}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={{ shift: 13 }}
      actionLabel={(options) => (options.shift === 13 ? "Apply ROT13" : "Shift letters")}
      safetyNotice="A Caesar cipher is a puzzle cipher and is easy to break. Do not use it to protect secrets."
      safetyNoticeTone="info"
      renderOptions={(options, setOptions) => (
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="caesar-shift">Shift (-25 to 25)</Label>
            <Input id="caesar-shift" type="number" inputMode="numeric" min={-25} max={25} step={1} className="h-11 w-28" value={Number.isFinite(options.shift) ? options.shift : ""} onChange={(event) => setOptions({ shift: event.target.value === "" ? Number.NaN : Number(event.target.value) })} />
          </div>
          <Button type="button" variant={options.shift === 13 ? "default" : "outline"} aria-pressed={options.shift === 13} className="h-11" onClick={() => setOptions({ shift: 13 })}>ROT13</Button>
          <Button type="button" variant="outline" className="h-11" onClick={() => setOptions({ shift: Number.isFinite(options.shift) ? -options.shift : 13 })}>Reverse direction</Button>
        </div>
      )}
      specs={{ input: "Text", output: "Shifted text", maxSize: "1 MB" }}
    />
  );
}
