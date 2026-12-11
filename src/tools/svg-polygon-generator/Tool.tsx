import { Pentagon } from "lucide-react";
import CodeEditor from "@/components/CodeEditor";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, ChoiceRow, NumberField } from "../shared/TextOptionControls";
import { ColorField, SvgResult } from "../shared/ColorControls";
import { CssStage } from "../shared/CssPreview";
import config from "./tool.config";
import { DEFAULT_SVG_POLYGON_OPTIONS, polygonClipPath, polygonSvg, type SvgPolygonOptions } from "./engine";

export default function SvgPolygonGeneratorTool() {
  return (
    <TextToolShell<SvgPolygonOptions>
      config={config}
      icon={Pentagon}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_SVG_POLYGON_OPTIONS}
      actionLabel={(options) => (options.output === "svg" ? "Generate SVG" : "Generate CSS")}
      downloadLabel="Download result"
      fileName={(options) => (options.output === "svg" ? "polygon.svg" : "polygon-clip-path.css")}
      renderCustomInput={(options, setOptions) => {
        const number = (key: "sides" | "radius" | "inner" | "rotation" | "strokeWidth", label: string, min: number, max: number, step?: number) => <NumberField id={`polygon-${key}`} label={label} value={options[key]} min={min} max={max} step={step} onChange={(value) => setOptions({ ...options, [key]: value })} />;
        return (
          <div className="space-y-4">
            <ChoiceRow label="Shape" value={options.star ? "star" : "polygon"} choices={[["polygon", "Polygon"], ["star", "Star"]]} onChange={(shape) => setOptions({ ...options, star: shape === "star" })} />
            <ChoiceRow label="Result" value={options.output} choices={[["svg", "SVG file"], ["clip-path", "CSS clip-path"]]} onChange={(output) => setOptions({ ...options, output })} />
            <div className="grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
              {number("sides", options.star ? "Points (3 to 20)" : "Sides (3 to 20)", 3, 20)}
              {number("rotation", "Rotation in degrees (0 to 360)", 0, 360, 0.5)}
              {options.star && number("inner", "Inner size in % of the radius (5 to 95)", 5, 95)}
              {options.output === "svg" && number("radius", "Radius (10 to 1000)", 10, 1000)}
              {options.output === "svg" && number("strokeWidth", "Outline width (0 to 50)", 0, 50, 0.5)}
              {options.output === "svg" && <ColorField id="polygon-fill" label="Fill colour" value={options.fill} onChange={(fill) => setOptions({ ...options, fill })} />}
              {options.output === "svg" && <ColorField id="polygon-stroke" label="Outline colour" value={options.stroke} onChange={(stroke) => setOptions({ ...options, stroke })} />}
            </div>
            {options.output === "clip-path" && <CheckOption label="Stretch to the box edges" checked={options.stretch} onChange={(stretch) => setOptions({ ...options, stretch })} />}
            {options.output === "svg" ? (
              <CssStage label="Preview of the shape" make={() => polygonSvg(options)}>
                {(svg) => <img alt="The shape as drawn" className="mx-auto h-64 w-full object-contain" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} />}
              </CssStage>
            ) : (
              <CssStage label="Preview of the clipped box" make={() => polygonClipPath(options).slice("clip-path: ".length, -1)}>
                {(clipPath) => <div className="flex min-h-64 items-center justify-center"><div className="h-56 w-56 max-w-full bg-primary" style={{ clipPath }} /></div>}
              </CssStage>
            )}
          </div>
        );
      }}
      renderResult={(output, options) => (options.output === "svg" ? <SvgResult output={output} /> : <CodeEditor value={output} readOnly label="Result" language="text" minHeight={80} maxHeight={220} showCopyButton={false} />)}
      specs={{ input: "Settings", output: "SVG or CSS" }}
    />
  );
}
