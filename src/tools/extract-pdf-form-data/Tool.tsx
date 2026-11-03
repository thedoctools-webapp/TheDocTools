import { FileOutput } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { FormDataOptions } from "./engine";

const ExtractPdfFormDataTool = () => (
  <ToolShell<FormDataOptions>
    config={config}
    icon={FileOutput}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "Read form"}
  />
);

export default ExtractPdfFormDataTool;
