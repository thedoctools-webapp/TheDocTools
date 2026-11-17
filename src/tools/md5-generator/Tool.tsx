import { Fingerprint } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function Md5GeneratorTool() {
  return (
    <TextToolShell
      config={config}
      icon={Fingerprint}
      colorClass="bg-role-security"
      loadEngine={() => import("./engine")}
      actionLabel="Generate MD5"
      safetyNotice="MD5 has practical collision attacks. Use it only for legacy checksum comparisons, not for passwords, signatures, or security decisions."
    />
  );
}