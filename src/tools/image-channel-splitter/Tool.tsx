import { Layers } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import { Group } from "../shared/PixelControls";
import config from "./tool.config";
import type { ChannelOptions } from "./engine";

const ImageChannelSplitterTool = () => (
  <ToolShell<ChannelOptions>
    config={config}
    icon={Layers}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ channel: "all", look: "grey" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Split channels of ${n} pictures` : "Split channels")}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <Group label="Channel"><ChoiceButtons label="Channel" value={o.channel} choices={[["all", "All channels"], ["red", "Red"], ["green", "Green"], ["blue", "Blue"], ["alpha", "Alpha"]]} onChange={(channel) => set({ ...o, channel })} /></Group>
        <Group label="Show as"><ChoiceButtons label="Show as" value={o.look} choices={[["grey", "Grey"], ["colour", "Its own colour"]]} onChange={(look) => set({ ...o, look })} /></Group>
      </div>
    )}
  />
);

export default ImageChannelSplitterTool;
