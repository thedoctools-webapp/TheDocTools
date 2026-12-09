import { Hash } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { LiveStats } from "../shared/TextOptionControls";
import config from "./tool.config";
import { syllableTotals } from "./engine";

export default function SyllableCounterTool() {
  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={Hash}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Count syllables per line"
      safetyNotice="Syllables are estimated from English spelling. Unusual words can be off by one, and words in other alphabets are not counted."
      safetyNoticeTone="info"
      renderInputFeedback={(input) => {
        const totals = syllableTotals(input);
        return <LiveStats label="Live syllable totals" entries={[["Words", totals.words], ["Syllables (estimate)", totals.syllables], ["Avg per word", totals.average], ["Not counted", totals.notCounted]]} />;
      }}
      specs={{ input: "English text", output: "Syllable report", maxSize: "1 MB" }}
    />
  );
}
