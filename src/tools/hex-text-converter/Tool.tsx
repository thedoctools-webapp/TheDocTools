import { Binary } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import type { HexTextOptions } from "./engine";
import config from "./tool.config";

const DIRECTIONS = [["encode", "Text to hex"], ["decode", "Hex to text"]] as const;

export default function HexTextConverterTool() {
  return (
    <TextToolShell<HexTextOptions>
      config={config}
      icon={Binary}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ direction: "encode" }}
      actionLabel={(options) => (options.direction === "decode" ? "Convert to text" : "Convert to hex")}
      renderOptions={(options, setOptions) => (
        <ChoiceButtons label="Direction" value={options.direction} choices={DIRECTIONS} onChange={(direction) => setOptions({ direction })} />
      )}
      specs={{ input: "Text or hex", output: "Hex or text", maxSize: "1 MB" }}
    />
  );
}
