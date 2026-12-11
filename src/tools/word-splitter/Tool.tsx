import { Scissors } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceRow } from "../shared/TextOptionControls";
import { TitleList, useWordParts } from "../shared/OfficeParts";
import { SPLIT_CHOICES, nothingToSplit, type SplitAt } from "../shared/wordDocument";
import config from "./tool.config";
import type { Options } from "./engine";

function SplitOptions({ options, set, file }: { options: Options; set: (o: Options) => void; file: File | undefined }) {
  const listing = useWordParts(file, options.at);
  return (
    <div className="space-y-4">
      <ChoiceRow<SplitAt> label="Split at" value={options.at} choices={SPLIT_CHOICES} onChange={(at) => set({ at })} />
      <TitleList listing={listing} what="parts" untitled="Untitled part" empty={nothingToSplit(options.at)} label={(n) => `This gives ${n} Word files:`} />
    </div>
  );
}

const WordSplitterTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Scissors}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{ at: "h1" }}
    reorderable={false}
    actionLabel={() => "Split"}
    renderOptions={(o, set, files) => <SplitOptions options={o} set={set} file={files[0]} />}
  />
);

export default WordSplitterTool;
