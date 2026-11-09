import { AlignLeft } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { WordCountOptions } from "./engine";

const PdfWordCounterTool = () => (
  <ToolShell<WordCountOptions>
    config={config}
    icon={AlignLeft}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "Count words"}
  />
);

export default PdfWordCounterTool;
