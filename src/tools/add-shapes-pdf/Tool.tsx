import { Pentagon } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ShapeOptionsPanel } from "../shared/ShapeOptionsPanel";
import config from "./tool.config";
import type { DrawOptions } from "./engine";

const KINDS = [
  { v: "rectangle" as const, label: "Rectangle" },
  { v: "ellipse" as const, label: "Oval" },
  { v: "line" as const, label: "Line" },
];

const AddShapesPdfTool = () => (
  <ToolShell<DrawOptions>
    config={config}
    icon={Pentagon}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ shape: "rectangle", x1: 20, y1: 20, x2: 80, y2: 35, color: "#1e63d6", filled: false, thickness: 3, opacity: 1, pages: "first" }}
    reorderable={false}
    actionLabel={() => "Add shape"}
    renderOptions={(o, set) => <ShapeOptionsPanel o={o} set={set} kinds={KINDS} />}
  />
);

export default AddShapesPdfTool;
