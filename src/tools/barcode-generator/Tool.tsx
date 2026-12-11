import { Barcode } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, ChoiceRow, NumberField } from "../shared/TextOptionControls";
import { CodePictureResult } from "../shared/CodePictureResult";
import config from "./tool.config";
import { BARCODE_FORMATS, BARCODE_HINTS, DEFAULT_BARCODE_OPTIONS, type BarcodeOptions } from "./engine";

export default function BarcodeGeneratorTool() {
  return (
    <TextToolShell<BarcodeOptions>
      config={config}
      icon={Barcode}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_BARCODE_OPTIONS}
      actionLabel="Create barcode"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <ChoiceRow label="Barcode type" value={options.format} choices={BARCODE_FORMATS} onChange={(format) => setOptions({ ...options, format })} />
          <div className="space-y-1">
            <Label htmlFor="barcode-value">Text or number</Label>
            <Input id="barcode-value" className="h-11 max-w-md font-mono" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="barcode-hint" value={options.value} onChange={(event) => setOptions({ ...options, value: event.target.value })} />
            <p id="barcode-hint" className="text-xs text-muted-foreground">{BARCODE_HINTS[options.format]}</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <NumberField id="barcode-width" label="Bar width in pixels (1 to 8)" value={options.moduleWidth} min={1} max={8} onChange={(moduleWidth) => setOptions({ ...options, moduleWidth })} />
            <NumberField id="barcode-height" label="Bar height in pixels (20 to 400)" value={options.barHeight} min={20} max={400} onChange={(barHeight) => setOptions({ ...options, barHeight })} />
          </div>
          <CheckOption label="Print the text under the bars" checked={options.showText} onChange={(showText) => setOptions({ ...options, showText })} />
        </div>
      )}
      renderResult={(output) => <CodePictureResult svg={output} alt="The generated barcode" pngName="barcode.png" note="Black bars on white with a clear zone on both sides. Test the barcode with a scanner before printing a batch." />}
      copyLabel={() => "Copy SVG code"}
      downloadLabel="Download SVG"
      specs={{ input: "Text or number", output: "SVG or PNG picture" }}
    />
  );
}
