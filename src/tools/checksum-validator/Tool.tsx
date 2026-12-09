import { ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import type { ChecksumOptions } from "./engine";
import config from "./tool.config";

export default function ChecksumValidatorTool() {
  return (
    <TextToolShell<ChecksumOptions>
      config={config}
      icon={ShieldCheck}
      colorClass="bg-role-security"
      loadEngine={() => import("./engine")}
      defaultOptions={{ expected: "" }}
      actionLabel="Compute checksums"
      safetyNotice="MD5 and SHA-1 are shown for comparing against older published checksums only. Prefer SHA-256 or SHA-512 when you can choose."
      safetyNoticeTone="info"
      renderOptions={(options, setOptions) => (
        <div className="space-y-1">
          <Label htmlFor="checksum-expected">Expected checksum (optional)</Label>
          <Input id="checksum-expected" className="h-11 font-mono" autoComplete="off" spellCheck={false} value={options.expected} onChange={(event) => setOptions({ expected: event.target.value })} placeholder="Paste an MD5, SHA-1, SHA-256 or SHA-512 value to compare" />
        </div>
      )}
      specs={{ input: "Text", output: "Checksums", maxSize: "1 MB" }}
    />
  );
}
