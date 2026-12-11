import { Regex } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import { ChoiceRow, TextField } from "../shared/TextOptionControls";
import { useRegexRun } from "../shared/useRegexRun";
import { REGEX_LIMITS, type RegexMatch } from "../shared/regexRun";
import config from "./tool.config";
import { DEFAULT_REGEX_TESTER_OPTIONS, type RegexTesterOptions } from "./engine";

const PATTERNS: ReadonlyArray<readonly [string, string]> = [
  ["Email", "[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}"],
  ["Web address", "https?://[\\w.-]+(?:\\.[\\w]+)+[/\\w.-]*"],
  ["IPv4 address", "\\b\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\b"],
  ["Date (YYYY-MM-DD)", "\\d{4}-\\d{2}-\\d{2}"],
  ["Hex colour", "#[0-9a-fA-F]{3,8}\\b"],
  ["Whole number", "-?\\d+"],
];

/** The text cut into plain and matched pieces. Empty matches have nothing to mark and are skipped. */
function pieces(text: string, matches: RegexMatch[]): { text: string; hit: boolean }[] {
  const out: { text: string; hit: boolean }[] = [];
  let at = 0;
  for (const m of matches) {
    if (m.match.length === 0 || m.index < at) continue;
    if (m.index > at) out.push({ text: text.slice(at, m.index), hit: false });
    out.push({ text: m.match, hit: true });
    at = m.index + m.match.length;
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false });
  return out;
}

function LiveMatches({ input, options }: { input: string; options: RegexTesterOptions }) {
  const active = options.pattern !== "" && input !== "";
  const outcome = useRegexRun({ pattern: options.pattern, flags: options.flags, text: input }, active);
  if (!active) return <p className="text-sm text-muted-foreground">Type a pattern and some text to see the matches here.</p>;
  if (!outcome) return <p role="status" className="text-sm text-muted-foreground">Checking the pattern...</p>;
  if (outcome.error) return <p role="alert" className="rounded-md border border-destructive p-3 font-mono text-sm text-destructive">{outcome.error}</p>;
  return (
    <section aria-label="Live matches" className="space-y-2">
      <p role="status" className="text-sm font-medium text-foreground">
        {outcome.count.toLocaleString("en-US")} {outcome.count === 1 ? "match" : "matches"}
        {outcome.count > outcome.matches.length ? `. Only the first ${REGEX_LIMITS.matches} are marked.` : ""}
        {!options.flags.includes("g") && outcome.count === 1 ? " (without the g flag only the first is found)" : ""}
      </p>
      {outcome.count > 0 && (
        <div data-testid="regex-highlight" className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-card p-3 font-mono text-sm leading-6 text-foreground" tabIndex={0} role="region" aria-label="Text with matches marked">
          {pieces(input, outcome.matches).map((piece, index) => piece.hit ? <mark key={index} className="rounded bg-primary/25 px-0.5 text-foreground">{piece.text}</mark> : <span key={index}>{piece.text}</span>)}
        </div>
      )}
    </section>
  );
}

const loadEngine = async () => {
  const [engine, worker] = await Promise.all([import("./engine"), import("../shared/regexWorker")]);
  return { run: (input: string, options: RegexTesterOptions, ctx: Parameters<typeof engine.run>[2]) => engine.run(input, options, ctx, (request) => worker.runRegexInWorker(request, 3000, ctx.signal)) };
};

export default function RegexTesterTool() {
  return (
    <TextToolShell<RegexTesterOptions>
      config={config}
      icon={Regex}
      colorClass="bg-role-dev"
      loadEngine={loadEngine}
      defaultOptions={DEFAULT_REGEX_TESTER_OPTIONS}
      actionLabel={(options) => (options.mode === "replace" ? "Run replace" : "Run match list")}
      renderOptions={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <TextField id="regex-pattern" label="Pattern" className="w-full sm:w-96" placeholder="\d+" value={options.pattern} onChange={(pattern) => setOptions({ ...options, pattern })} />
            <TextField id="regex-flags" label="Flags" className="w-24" placeholder="g" value={options.flags} onChange={(flags) => setOptions({ ...options, flags })} />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Ready-made patterns">
            {PATTERNS.map(([name, pattern]) => <Button key={name} type="button" size="sm" variant={options.pattern === pattern ? "default" : "outline"} aria-pressed={options.pattern === pattern} className="min-h-11" onClick={() => setOptions({ ...options, pattern })}>{name}</Button>)}
          </div>
          <ChoiceRow label="Result" value={options.mode} choices={[["match", "List of matches"], ["replace", "Text after replacing"]]} onChange={(mode) => setOptions({ ...options, mode })} />
          {options.mode === "replace" && <TextField id="regex-replacement" label="Replace each match with" className="w-full sm:w-96" placeholder="$1" value={options.replacement} onChange={(replacement) => setOptions({ ...options, replacement })} />}
        </div>
      )}
      renderInputFeedback={(input, options) => <LiveMatches input={input} options={options} />}
      specs={{ input: "Pattern and text", output: "Matches or text", maxSize: "50,000 characters" }}
    />
  );
}
