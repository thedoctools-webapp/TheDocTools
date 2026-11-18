import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function JsonToBase64Tool() {
  return (
    <TextToolShell
      config={config}
      icon={Code}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Encode to Base64"
      safetyNotice="Base64 is encoding, not encryption. Do not use it to protect sensitive information."
      specs={{ input: "JSON", output: "Base64", maxSize: "1 MB" }}
    />
  );
}