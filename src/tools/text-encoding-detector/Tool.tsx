import { Search } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function TextEncodingDetectorTool() {
  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={Search}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Analyze encoding"
      safetyNotice="Pasted text is already decoded, so the original file encoding cannot be detected. The report shows which encodings can hold this text and flags signs of an earlier wrong decoding."
      safetyNoticeTone="info"
      specs={{ input: "Text", output: "Encoding report", maxSize: "1 MB" }}
    />
  );
}
