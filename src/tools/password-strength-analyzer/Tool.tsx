import { ShieldCheck } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function PasswordStrengthAnalyzerTool() {
  return (
    <TextToolShell
      config={config}
      icon={ShieldCheck}
      colorClass="bg-role-security"
      loadEngine={() => import("./engine")}
      actionLabel="Analyze password"
      safetyNotice="The result is an estimate. It cannot detect names, dictionary words or passwords that have appeared in data leaks."
      safetyNoticeTone="info"
      specs={{ input: "Password", output: "Report" }}
    />
  );
}
