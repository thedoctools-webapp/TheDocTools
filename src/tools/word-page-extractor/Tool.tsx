import { useEffect, useRef } from "react";
import { FileOutput } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceRow } from "../shared/TextOptionControls";
import { PartPicker, useWordParts } from "../shared/OfficeParts";
import { SPLIT_CHOICES, nothingToSplit, type SplitAt } from "../shared/wordDocument";
import config from "./tool.config";
import type { Options } from "./engine";

function ExtractOptions({ options, set, file }: { options: Options; set: (o: Options) => void; file: File | undefined }) {
  const listing = useWordParts(file, options.at);
  // Ticks belong to one file: another file starts with none.
  const seen = useRef(file);
  useEffect(() => { if (seen.current !== file) { seen.current = file; set({ at: options.at, keep: [] }); } }, [file, options.at, set]);
  return (
    <div className="space-y-4">
      <ChoiceRow<SplitAt> label="Divide the document at" value={options.at} choices={SPLIT_CHOICES} onChange={(at) => set({ at, keep: [] })} />
      <PartPicker listing={listing} keep={options.keep} onChange={(keep) => set({ ...options, keep })} empty={nothingToSplit(options.at)} />
    </div>
  );
}

const WordPageExtractorTool = () => (
  <ToolShell<Options>
    config={config}
    icon={FileOutput}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{ at: "h1", keep: [] }}
    reorderable={false}
    actionLabel={() => "Extract"}
    renderOptions={(o, set, files) => <ExtractOptions options={o} set={set} file={files[0]} />}
  />
);

export default WordPageExtractorTool;
