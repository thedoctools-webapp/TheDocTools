import { Replace } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, TextField } from "../shared/TextOptionControls";
import { useRegexRun } from "../shared/useRegexRun";
import config from "./tool.config";
import { DEFAULT_FIND_REPLACE_OPTIONS, countText, findPattern, type FindReplaceOptions } from "./engine";

function LiveCount({ input, options }: { input: string; options: FindReplaceOptions }) {
  const active = options.find !== "" && input !== "";
  const search = active ? findPattern(options) : { pattern: "", flags: "" };
  const outcome = useRegexRun({ pattern: search.pattern, flags: search.flags, text: input }, active);
  if (!active) return <p className="text-sm text-muted-foreground">Type what to find to see how many matches there are.</p>;
  if (!outcome) return <p role="status" className="text-sm text-muted-foreground">Counting...</p>;
  if (outcome.error) return <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{outcome.error}</p>;
  return <p role="status" data-testid="find-count" className="text-sm font-medium text-foreground">{countText(outcome.count)} in the text</p>;
}

const loadEngine = async () => {
  const [engine, worker] = await Promise.all([import("./engine"), import("../shared/regexWorker")]);
  return { run: (input: string, options: FindReplaceOptions, ctx: Parameters<typeof engine.run>[2]) => engine.run(input, options, ctx, (request) => worker.runRegexInWorker(request, 3000, ctx.signal)) };
};

export default function FindAndReplaceTool() {
  return (
    <TextToolShell<FindReplaceOptions>
      config={config}
      icon={Replace}
      colorClass="bg-role-text"
      loadEngine={loadEngine}
      defaultOptions={DEFAULT_FIND_REPLACE_OPTIONS}
      actionLabel="Replace all"
      renderOptions={(options, setOptions) => (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            <TextField id="find-text" label="Find" className="w-full sm:w-72" value={options.find} onChange={(find) => setOptions({ ...options, find })} />
            <TextField id="replace-text" label="Replace with" className="w-full sm:w-72" value={options.replace} onChange={(replace) => setOptions({ ...options, replace })} />
          </div>
          <div className="flex flex-wrap gap-x-6">
            <CheckOption label="Match case" checked={options.caseSensitive} onChange={(caseSensitive) => setOptions({ ...options, caseSensitive })} />
            {!options.regex && <CheckOption label="Whole words only" checked={options.wholeWord} onChange={(wholeWord) => setOptions({ ...options, wholeWord })} />}
            <CheckOption label="Regular expression" checked={options.regex} onChange={(regex) => setOptions({ ...options, regex })} />
          </div>
          <p className="text-xs text-muted-foreground">{options.regex ? "The text to find is read as a JavaScript regular expression; $1 and $& in the replacement stand for parts of the match." : "Both boxes are used exactly as typed, including dots, brackets and dollar signs. Leave Replace with empty to delete the matches."}</p>
        </div>
      )}
      renderInputFeedback={(input, options) => <LiveCount input={input} options={options} />}
      specs={{ input: "Text", output: "Text", maxSize: "50,000 characters" }}
    />
  );
}
