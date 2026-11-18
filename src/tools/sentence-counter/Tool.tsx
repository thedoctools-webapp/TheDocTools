import { AlignLeft } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { countSentences } from "../shared/textStats";
import config from "./tool.config";

export default function SentenceCounterTool() {
  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={AlignLeft}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Count sentences"
      renderInputFeedback={(input) => {
        const stats = countSentences(input);
        return (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Live sentence statistics" aria-live="polite">
            <div className="rounded-md border border-border bg-card p-3 text-center"><div className="text-2xl font-bold text-foreground">{stats.sentences}</div><div className="text-xs text-muted-foreground">Sentences</div></div>
            <div className="rounded-md border border-border bg-card p-3 text-center"><div className="text-2xl font-bold text-foreground">{stats.averageWords}</div><div className="text-xs text-muted-foreground">Average words</div></div>
            <div className="rounded-md border border-border bg-card p-3 text-center"><div className="text-2xl font-bold text-foreground">{stats.longestWords}</div><div className="text-xs text-muted-foreground">Longest</div></div>
            <div className="rounded-md border border-border bg-card p-3 text-center"><div className="text-2xl font-bold text-foreground">{stats.shortestWords}</div><div className="text-xs text-muted-foreground">Shortest</div></div>
          </div>
        );
      }}
      specs={{ input: "Text", output: "Sentence report", maxSize: "1 MB" }}
    />
  );
}