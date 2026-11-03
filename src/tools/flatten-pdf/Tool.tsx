import { Layers } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { FlattenOptions } from "./engine";

const FlattenPdfTool = () => (
  <ToolShell<FlattenOptions>
    config={config}
    icon={Layers}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Flatten ${n} PDFs` : "Flatten PDF")}
    renderOptions={() => (
      <p className="text-sm text-muted-foreground">Filled-in answers stay visible but can no longer be changed. Comments and notes are kept as they are.</p>
    )}
  />
);

export default FlattenPdfTool;
