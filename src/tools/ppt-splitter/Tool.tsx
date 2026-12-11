import { Scissors } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceRow, TextField } from "../shared/TextOptionControls";
import { TitleList, useSlideTitles } from "../shared/OfficeParts";
import config from "./tool.config";
import type { Options } from "./engine";

function SplitOptions({ options, set, file }: { options: Options; set: (o: Options) => void; file: File | undefined }) {
  const listing = useSlideTitles(file);
  return (
    <div className="space-y-4">
      <ChoiceRow<Options["mode"]> label="Make" value={options.mode} choices={[["each", "One file per slide"], ["groups", "Files from slide ranges"]]} onChange={(mode) => set({ ...options, mode })} />
      {options.mode === "groups" && (
        <TextField id="ps-groups" className="w-full max-w-sm" label="Slides for each file, separated by commas (for example 1-3, 4-10)" value={options.groups} onChange={(groups) => set({ ...options, groups })} placeholder="1-3, 4-10" />
      )}
      <TitleList listing={listing} what="slides" untitled="Slide without a title" label={(n) => `${n} ${n === 1 ? "slide" : "slides"}, in the order they are shown:`} />
    </div>
  );
}

const PptSplitterTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Scissors}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{ mode: "each", groups: "" }}
    reorderable={false}
    actionLabel={() => "Split"}
    renderOptions={(o, set, files) => <SplitOptions options={o} set={set} file={files[0]} />}
  />
);

export default PptSplitterTool;
