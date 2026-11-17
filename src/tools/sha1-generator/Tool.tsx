import { Fingerprint } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function Sha1GeneratorTool() {
  return (
    <TextToolShell
      config={config}
      icon={Fingerprint}
      colorClass="bg-role-security"
      loadEngine={() => import("./engine")}
      actionLabel="Generate SHA-1"
      safetyNotice="SHA-1 is obsolete and collision-broken. Use it only to compare legacy checksums, never for passwords, signatures, or security decisions."
    />
  );
}