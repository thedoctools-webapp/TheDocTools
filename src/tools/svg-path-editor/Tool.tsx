import { PenTool } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, NumberField } from "../shared/TextOptionControls";
import { ColorField, SvgResult } from "../shared/ColorControls";
import { CssStage } from "../shared/CssPreview";
import config from "./tool.config";
import { DEFAULT_SVG_PATH_OPTIONS, svgPath, type SvgPathOptions } from "./engine";

export default function SvgPathEditorTool() {
  return (
    <TextToolShell<SvgPathOptions>
      config={config}
      icon={PenTool}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_SVG_PATH_OPTIONS}
      actionLabel="Generate SVG"
      downloadLabel="Download SVG"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="path-data">Path data</Label>
            <Textarea id="path-data" className="max-w-2xl font-mono" rows={4} spellCheck={false} value={options.path} onChange={(event) => setOptions({ ...options, path: event.target.value })} />
            <p className="text-xs text-muted-foreground">Commands M, L, H, V, C, S, Q, T, A and Z with numbers. The path must start with M.</p>
          </div>
          <div className="grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
            <ColorField id="path-stroke" label="Line colour" value={options.stroke} onChange={(stroke) => setOptions({ ...options, stroke })} />
            <NumberField id="path-stroke-width" label="Line width (0 to 100)" value={options.strokeWidth} min={0} max={100} step={0.5} onChange={(strokeWidth) => setOptions({ ...options, strokeWidth })} />
            <NumberField id="path-width" label="Drawing width (1 to 10000)" value={options.width} min={1} max={10000} onChange={(width) => setOptions({ ...options, width })} />
            <NumberField id="path-height" label="Drawing height (1 to 10000)" value={options.height} min={1} max={10000} onChange={(height) => setOptions({ ...options, height })} />
          </div>
          <CheckOption label="Fill the shape" checked={options.filled} onChange={(filled) => setOptions({ ...options, filled })} />
          {options.filled && <ColorField id="path-fill" label="Fill colour" value={options.fill} onChange={(fill) => setOptions({ ...options, fill })} />}
          <CssStage label="Preview of the path" make={() => svgPath(options)}>
            {(svg) => <img alt="The path as drawn" className="mx-auto h-64 w-full object-contain" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} />}
          </CssStage>
        </div>
      )}
      renderResult={(output) => <SvgResult output={output} />}
      specs={{ input: "Path data", output: "SVG file" }}
    />
  );
}
