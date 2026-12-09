import { FileText } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, ChoiceButtons } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_LOREM_OPTIONS, LOREM_LIMITS, type LoremOptions, type LoremUnit } from "./engine";

export default function LoremIpsumGeneratorTool() {
  return (
    <TextToolShell<LoremOptions>
      config={config}
      icon={FileText}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_LOREM_OPTIONS}
      actionLabel="Generate text"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-3">
          <ChoiceButtons<LoremUnit> label="What to count" value={options.unit} choices={[["paragraphs", "Paragraphs"], ["sentences", "Sentences"], ["words", "Words"]]} onChange={(unit) => setOptions({ ...options, unit })} />
          <div className="space-y-1">
            <Label htmlFor="lorem-count">How many (1 to {LOREM_LIMITS[options.unit]})</Label>
            <Input id="lorem-count" type="number" inputMode="numeric" min={1} max={LOREM_LIMITS[options.unit]} step={1} className="h-11 w-32" value={Number.isFinite(options.count) ? options.count : ""} onChange={(event) => setOptions({ ...options, count: event.target.value === "" ? Number.NaN : Number(event.target.value) })} />
          </div>
          <CheckOption label={'Start with "Lorem ipsum dolor sit amet"'} checked={options.startWithLorem} onChange={(startWithLorem) => setOptions({ ...options, startWithLorem })} />
        </div>
      )}
      specs={{ input: "None", output: "Text" }}
    />
  );
}
