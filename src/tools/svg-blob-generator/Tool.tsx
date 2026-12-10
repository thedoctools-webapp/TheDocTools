import { Sparkles } from "lucide-react";
import { ColorField, SvgResult } from "../shared/ColorControls";
import { NumberField } from "../shared/TextOptionControls";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_SVG_BLOB_OPTIONS, type SvgBlobOptions } from "./engine";

export default function SvgBlobGeneratorTool() {
  return (
    <TextToolShell<SvgBlobOptions>
      config={config}
      icon={Sparkles}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_SVG_BLOB_OPTIONS}
      actionLabel="Generate shape"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <ColorField id="blob-color" label="Fill colour" value={options.color} onChange={(color) => setOptions({ ...options, color })} />
            <NumberField id="blob-points" label="Points (3 to 20)" value={options.points} min={3} max={20} onChange={(points) => setOptions({ ...options, points })} />
          </div>
        </div>
      )}
      renderResult={(output) => <SvgResult output={output} />}
      specs={{ input: "Settings", output: "Code" }}
    />
  );
}
