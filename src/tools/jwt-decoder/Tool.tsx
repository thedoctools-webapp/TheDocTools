import { KeyRound } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function JwtDecoderTool() {
  return (
    <TextToolShell
      config={config}
      icon={KeyRound}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Decode JWT"
      safetyNotice="Decoding does not verify the signature. Never trust a token's contents until your server has verified it."
      specs={{ input: "JWT", output: "JSON", maxSize: "1 MB" }}
    />
  );
}
