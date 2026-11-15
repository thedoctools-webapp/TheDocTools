import { BadgeCheck } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { SignatureOptions } from "./engine";

export default function DigitalSignatureValidatorTool() {
  return (
    <ToolShell<SignatureOptions>
      config={config}
      icon={BadgeCheck}
      colorClass="bg-role-security"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      reorderable={false}
      actionLabel={() => "Inspect signatures"}
    />
  );
}