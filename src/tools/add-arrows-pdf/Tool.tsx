import { ArrowRight } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ShapeOptionsPanel } from "../shared/ShapeOptionsPanel";
import config from "./tool.config";
import type { DrawOptions } from "./engine";

const KINDS = [
  { v: "arrow" as const, label: "One head" },
  { v: "double-arrow" as const, label: "Two heads" },
];

const AddArrowsPdfTool = () => (
  <ToolShell<DrawOptions>
    config={config}
    icon={ArrowRight}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ shape: "arrow", x1: 20, y1: 30, x2: 60, y2: 30, color: "#e53935", filled: false, thickness: 3, opacity: 1, pages: "first" }}
    reorderable={false}
    actionLabel={() => "Add arrow"}
    renderOptions={(o, set) => <ShapeOptionsPanel o={o} set={set} kinds={KINDS} />}
  />
);

export default AddArrowsPdfTool;
