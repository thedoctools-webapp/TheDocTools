import { Code } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const WordToHtmlTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Code}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{ page: true, pictures: true }}
    reorderable={false}
    actionLabel={() => "Convert to HTML"}
    renderOptions={(o, set) => (
      <div>
        <CheckOption label="A complete page that opens on its own (off: the content only, for pasting into a page)" checked={o.page} onChange={(page) => set({ ...o, page })} />
        <CheckOption label="Keep pictures, stored inside the HTML file" checked={o.pictures} onChange={(pictures) => set({ ...o, pictures })} />
      </div>
    )}
  />
);

export default WordToHtmlTool;
