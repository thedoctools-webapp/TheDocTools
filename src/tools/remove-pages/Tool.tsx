import { Trash2 } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { PagePicker } from "../shared/PagePicker";
import config from "./tool.config";
import type { RemovePagesOptions } from "./engine";

const RemovePagesTool = () => (
  <ToolShell<RemovePagesOptions>
    config={config}
    icon={Trash2}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pages: [] }}
    reorderable={false}
    actionLabel={() => "Remove picked pages"}
    renderOptions={(o, set, files) => files[0] ? (
      <PagePicker file={files[0]} pages={o.pages} mode="exclude" onChange={(pages) => set({ pages })}
        hint={(n, total) => `Press pages to remove them. ${n} of ${total} picked.`} />
    ) : null}
  />
);

export default RemovePagesTool;
