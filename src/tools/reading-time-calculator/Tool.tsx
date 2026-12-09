import { Clock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { LiveStats } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_READING_TIME_OPTIONS, MAX_WPM, MIN_WPM, isValidWpm, readingTime, type ReadingTimeOptions } from "./engine";

export default function ReadingTimeCalculatorTool() {
  return (
    <TextToolShell<ReadingTimeOptions>
      config={config}
      icon={Clock}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_READING_TIME_OPTIONS}
      actionLabel="Create time report"
      renderOptions={(options, setOptions) => (
        <div className="space-y-1">
          <Label htmlFor="reading-wpm">Reading speed in words per minute ({MIN_WPM} to {MAX_WPM})</Label>
          <Input id="reading-wpm" type="number" inputMode="numeric" min={MIN_WPM} max={MAX_WPM} step={5} className="h-11 w-28" value={Number.isFinite(options.wpm) ? options.wpm : ""} onChange={(event) => setOptions({ wpm: event.target.value === "" ? Number.NaN : Number(event.target.value) })} />
          <p className="text-xs text-muted-foreground">Average adult: 225 | Careful: 150 | Skimming: 350</p>
        </div>
      )}
      renderInputFeedback={(input, options) => {
        if (!isValidWpm(options.wpm)) return null;
        const result = readingTime(input, options.wpm);
        return <LiveStats label="Live time estimate" entries={[["Words", result.words], ["Read time", result.read], ["Speak time", result.speak]]} />;
      }}
      specs={{ input: "Text", output: "Time estimate", maxSize: "1 MB" }}
    />
  );
}
