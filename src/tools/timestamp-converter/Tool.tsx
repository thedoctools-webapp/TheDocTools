import { Clock } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import TimestampControls from "./Controls";
import config from "./tool.config";
import { DEFAULT_TIMESTAMP_OPTIONS, type TimestampOptions } from "./engine";

export default function TimestampConverterTool() {
  return (
    <TextToolShell<TimestampOptions>
      config={config}
      icon={Clock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_TIMESTAMP_OPTIONS}
      actionLabel={(options) => (options.direction === "toTimestamp" ? "Convert to timestamp" : "Convert to date")}
      renderCustomInput={(options, setOptions) => <TimestampControls options={options} setOptions={setOptions} />}
      specs={{ input: "Timestamp or date", output: "Conversion" }}
    />
  );
}
