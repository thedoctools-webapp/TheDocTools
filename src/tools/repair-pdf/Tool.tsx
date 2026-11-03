import { Wrench } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { RepairOptions } from "./engine";

const RepairPdfTool = () => (
  <ToolShell<RepairOptions>
    config={config}
    icon={Wrench}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Repair ${n} PDFs` : "Repair PDF")}
    renderOptions={() => (
      <p className="text-sm text-muted-foreground">Every readable page is saved into a clean new file. Forms, links and bookmarks are kept.</p>
    )}
  />
);

export default RepairPdfTool;
