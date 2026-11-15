import { FileCheck } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";

export default function PdfToPdfaTool() {
  return (
    <ToolShell<Record<string, never>>
      config={config}
      icon={FileCheck}
      colorClass="bg-role-document"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      reorderable={false}
      actionLabel={() => "Prepare archival metadata"}
      renderOptions={() => (
        <div className="space-y-2 rounded-md border border-warning-border bg-warning-subtle p-4" role="note">
          <p className="text-sm font-semibold text-foreground">Metadata preparation only</p>
          <p className="text-sm text-muted-foreground">This can help organize a PDF for archiving. It does not make or certify an ISO PDF/A file. Use a dedicated PDF/A converter and validator when formal conformance is required.</p>
        </div>
      )}
    />
  );
}