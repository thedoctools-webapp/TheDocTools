import { ArrowLeftRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import { ColorField, ColorResult, paintable } from "../shared/ColorControls";
import config from "./tool.config";
import { DEFAULT_WCAG_PAIR_OPTIONS, type WcagPairOptions } from "./engine";

export default function WcagColorPairTool() {
  return (
    <TextToolShell<WcagPairOptions>
      config={config}
      icon={ShieldCheck}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_WCAG_PAIR_OPTIONS}
      actionLabel="Check contrast"
      renderCustomInput={(options, setOptions) => {
        const text = paintable(options.foreground);
        const background = paintable(options.background);
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              <ColorField id="wcag-foreground" label="Text colour" value={options.foreground} onChange={(foreground) => setOptions({ ...options, foreground })} />
              <Button type="button" variant="outline" className="min-h-11" onClick={() => setOptions({ foreground: options.background, background: options.foreground })}><ArrowLeftRight className="h-4 w-4" aria-hidden="true" /> Swap</Button>
              <ColorField id="wcag-background" label="Background colour" value={options.background} onChange={(next) => setOptions({ ...options, background: next })} />
            </div>
            {text && background && (
              <div className="rounded-md border border-border p-6" style={{ backgroundColor: background, color: text }} aria-label="Sample of the text colour on the background">
                <p className="text-2xl font-bold">Large heading sample</p>
                <p className="text-base">Normal text sample at 16 px.</p>
              </div>
            )}
          </div>
        );
      }}
      renderResult={(output) => <ColorResult output={output} />}
      specs={{ input: "Two colours", output: "Contrast ratio and levels" }}
    />
  );
}
