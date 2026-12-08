import { Clock } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function JwtExpiryCheckerTool() {
  return (
    <TextToolShell
      config={config}
      icon={Clock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Check expiry"
      safetyNotice="This reads the dates written in the token. It does not verify the signature, so it cannot tell you the token is genuine."
      specs={{ input: "JWT", output: "Date report", maxSize: "1 MB" }}
    />
  );
}
