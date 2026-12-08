import { Radio } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function MorseToTextTool() {
  return (
    <TextToolShell
      config={config}
      icon={Radio}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Decode Morse"
      specs={{ input: "Morse code", output: "Text", maxSize: "1 MB" }}
    />
  );
}
