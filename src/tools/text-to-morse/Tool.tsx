import { Radio } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function TextToMorseTool() {
  return (
    <TextToolShell
      config={config}
      icon={Radio}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Convert to Morse"
      specs={{ input: "Text", output: "Morse code", maxSize: "1 MB" }}
    />
  );
}
