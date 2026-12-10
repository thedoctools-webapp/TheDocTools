import { Layers } from "lucide-react";
import { ColorField, ColorResult } from "../shared/ColorControls";
import { NumberField } from "../shared/TextOptionControls";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_SHADOW_LAYER_OPTIONS, type ShadowLayerOptions } from "./engine";

export default function ShadowLayerGeneratorTool() {
  return (
    <TextToolShell<ShadowLayerOptions>
      config={config}
      icon={Layers}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_SHADOW_LAYER_OPTIONS}
      actionLabel="Generate shadow"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <ColorField id="shadow-color" label="Shadow colour" value={options.color} onChange={(color) => setOptions({ ...options, color })} />
            <NumberField id="shadow-layers" label="Layers (1 to 10)" value={options.layers} min={1} max={10} onChange={(layers) => setOptions({ ...options, layers })} />
          </div>
        </div>
      )}
      renderResult={(output) => <ColorResult output={output} />}
      specs={{ input: "Settings", output: "Code" }}
    />
  );
}
