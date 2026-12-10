import { Calculator } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_OPTIONS, type AngleUnit, type CalculatorOptions } from "./engine";

export default function ScientificCalculatorTool() {
  return (
    <TextToolShell<CalculatorOptions>
      config={config}
      icon={Calculator}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_OPTIONS}
      actionLabel="Calculate"
      renderOptions={(options, setOptions) => (
        <ChoiceRow<AngleUnit> label="Angles for sin, cos and tan" value={options.angle} choices={[["radians", "Radians"], ["degrees", "Degrees"]]} onChange={(angle) => setOptions({ ...options, angle })} />
      )}
      specs={{ input: "Expression", output: "Answer" }}
    />
  );
}
