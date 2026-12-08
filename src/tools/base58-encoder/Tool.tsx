import { Lock } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function Base58EncoderTool() {
  return (
    <TextToolShell
      config={config}
      icon={Lock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Encode to Base58"
      safetyNotice="Base58 is an encoding, not encryption. Anyone can decode it."
      safetyNoticeTone="info"
      specs={{ input: "Text", output: "Base58", maxSize: "1 MB" }}
    />
  );
}
