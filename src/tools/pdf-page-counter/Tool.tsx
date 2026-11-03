import { Hash } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { PageCountOptions } from "./engine";

const PdfPageCounterTool = () => (
  <ToolShell<PageCountOptions>
    config={config}
    icon={Hash}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Count pages in ${n} PDFs` : "Count pages")}
  />
);

export default PdfPageCounterTool;
