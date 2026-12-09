import { BarChart3 } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { LiveStats } from "../shared/TextOptionControls";
import config from "./tool.config";
import { textStatistics } from "./engine";

export default function TextStatisticsTool() {
  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={BarChart3}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Create statistics report"
      renderInputFeedback={(input) => {
        const s = textStatistics(input);
        return <LiveStats label="Live text statistics" entries={[["Characters", s.characters], ["No spaces", s.charactersNoSpaces], ["Words", s.words], ["Sentences", s.sentences], ["Paragraphs", s.paragraphs], ["Lines", s.lines], ["Uppercase", s.uppercase], ["Lowercase", s.lowercase], ["Digits", s.digits], ["Punctuation", s.punctuation], ["Spaces", s.spaces], ["Avg word length", s.averageWordLength.toFixed(1)]]} />;
      }}
      specs={{ input: "Text", output: "Statistics report", maxSize: "1 MB" }}
    />
  );
}
