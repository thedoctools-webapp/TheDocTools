import { FileCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import { DEFAULT_OPTIONS, type FileIntegrityOptions } from "./engine";

const FileIntegrityCheckerTool = () => (
  <ToolShell<FileIntegrityOptions>
    config={config}
    icon={FileCheck}
    colorClass="bg-role-security"
    loadEngine={() => import("./engine")}
    defaultOptions={DEFAULT_OPTIONS}
    reorderable={false}
    actionLabel={() => "Compute checksums"}
    renderOptions={(options, setOptions) => (
      <div className="space-y-1">
        <Label htmlFor="integrity-expected">Expected checksum (optional)</Label>
        <Input id="integrity-expected" className="h-11 font-mono" autoComplete="off" spellCheck={false} value={options.expected} onChange={(event) => setOptions({ expected: event.target.value })} placeholder="Paste an MD5, SHA-1, SHA-256 or SHA-512 value to compare" />
        <p className="text-xs text-muted-foreground">Spaces, colons and letter case are ignored. The kind of checksum is recognised from its length.</p>
      </div>
    )}
  />
);

export default FileIntegrityCheckerTool;
