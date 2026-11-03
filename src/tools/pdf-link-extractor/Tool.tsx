import { Link } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { LinkOptions } from "./engine";

const PdfLinkExtractorTool = () => (
  <ToolShell<LinkOptions>
    config={config}
    icon={Link}
    colorClass="bg-role-dev"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "Find links"}
  />
);

export default PdfLinkExtractorTool;
