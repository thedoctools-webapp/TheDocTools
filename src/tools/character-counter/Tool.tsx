import { AlignLeft } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { countCharacters } from "./engine";
import config from "./tool.config";

export default function CharacterCounterTool() {
  const renderCounts = (input: string) => {
    const counts = countCharacters(input);
    const entries: { label: string; value: string | number }[] = [
      { label: "Characters", value: counts.characters },
      { label: "Characters (no spaces)", value: counts.charactersNoSpaces },
      { label: "Words", value: counts.words },
      { label: "Sentences", value: counts.sentences },
      { label: "Lines", value: counts.lines },
      { label: "Paragraphs", value: counts.paragraphs },
      { label: "Reading time", value: `~${counts.readingTime} min` },
    ];
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Live text counts" aria-live="polite">
        {entries.map((entry) => (
          <div key={entry.label} className="rounded-md border border-border bg-card p-3 text-center">
            <div className="text-2xl font-bold text-foreground">{entry.value}</div>
            <div className="text-xs text-muted-foreground">{entry.label}</div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={AlignLeft}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Count text"
      renderInputFeedback={renderCounts}
      specs={{ input: "Text", output: "Count report", maxSize: "1 MB" }}
    />
  );
}