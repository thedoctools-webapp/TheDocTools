import { ChartNoAxesColumnIncreasing } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function AverageCalculatorTool() {
  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={ChartNoAxesColumnIncreasing}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Calculate statistics"
      specs={{ input: "Comma-separated numbers", output: "Statistical summary", maxSize: "1 MB" }}
    />
  );
}