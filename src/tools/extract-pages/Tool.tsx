import { FileOutput } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { PagePicker } from "../shared/PagePicker";
import config from "./tool.config";
import type { ExtractPagesOptions } from "./engine";

const ExtractPagesTool = () => (
  <ToolShell<ExtractPagesOptions>
    config={config}
    icon={FileOutput}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pages: [] }}
    reorderable={false}
    actionLabel={() => "Extract picked pages"}
    renderOptions={(o, set, files) => files[0] ? (
      <PagePicker file={files[0]} pages={o.pages} mode="include" onChange={(pages) => set({ pages })}
        hint={(n, total) => `Press pages to keep them. ${n} of ${total} picked.`} />
    ) : null}
  />
);

export default ExtractPagesTool;
