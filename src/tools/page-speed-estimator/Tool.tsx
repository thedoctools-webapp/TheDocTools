import { Zap } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function PageWeightCheckerTool() {
  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={Zap}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Check page weight"
      safetyNotice="This counts what the HTML loads. It cannot measure real loading time from pasted HTML, so it shows no speed figures."
      safetyNoticeTone="info"
      specs={{ input: "Page HTML", output: "Report", maxSize: "1 MB" }}
    />
  );
}
