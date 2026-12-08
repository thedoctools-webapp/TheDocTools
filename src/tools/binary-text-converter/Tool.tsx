import { Binary } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import type { BinaryTextOptions } from "./engine";
import config from "./tool.config";

const DIRECTIONS = [["encode", "Text to binary"], ["decode", "Binary to text"]] as const;

export default function BinaryTextConverterTool() {
  return (
    <TextToolShell<BinaryTextOptions>
      config={config}
      icon={Binary}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ direction: "encode" }}
      actionLabel={(options) => (options.direction === "decode" ? "Convert to text" : "Convert to binary")}
      renderOptions={(options, setOptions) => (
        <ChoiceButtons label="Direction" value={options.direction} choices={DIRECTIONS} onChange={(direction) => setOptions({ direction })} />
      )}
      specs={{ input: "Text or binary", output: "Binary or text", maxSize: "1 MB" }}
    />
  );
}
