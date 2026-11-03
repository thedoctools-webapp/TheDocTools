import { Unlock } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { RestrictionOptions } from "./engine";

const RemovePdfRestrictionsTool = () => (
  <ToolShell<RestrictionOptions>
    config={config}
    icon={Unlock}
    colorClass="bg-role-security"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Remove limits from ${n} PDFs` : "Remove limits")}
    renderOptions={() => (
      <p className="text-sm text-muted-foreground">
        For PDFs that open normally but block printing, copying or editing. If a PDF asks for a password to open, use Unlock PDF.
      </p>
    )}
  />
);

export default RemovePdfRestrictionsTool;
