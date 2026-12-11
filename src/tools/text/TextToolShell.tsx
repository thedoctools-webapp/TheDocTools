import { useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Copy, Download, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import ToolPageShell from "@/components/ToolPageShell";
import CodeEditor from "@/components/CodeEditor";
import { toast } from "sonner";
import type { EngineContext, EngineResult, ToolConfig } from "../types";
import { isWithinTextLimit } from "./textInputLimit";

interface TextEngine<O extends object> { run: (input: string, options: O, ctx: EngineContext) => Promise<EngineResult<string>> }
interface ToolSpecs { input?: string; output?: string; maxSize?: string }
type SafetyNoticeTone = "caution" | "info";

interface TextToolShellProps<O extends object> {
  config: ToolConfig;
  icon: LucideIcon;
  colorClass: string;
  loadEngine: () => Promise<TextEngine<O>>;
  defaultOptions?: O;
  actionLabel?: string | ((options: O) => string);
  safetyNotice?: string;
  safetyNoticeTone?: SafetyNoticeTone;
  renderCustomInput?: (options: O, setOptions: (options: O) => void) => ReactNode;
  renderInputFeedback?: (input: string, options: O) => ReactNode;
  renderOptions?: (options: O, setOptions: (options: O) => void) => ReactNode;
  renderResult?: (output: string, options: O) => ReactNode;
  onResult?: (output: string, options: O) => void;
  copyLabel?: (options: O) => string;
  downloadLabel?: string;
  /** The saved file's name when it depends on the settings; otherwise the config's name is used. */
  fileName?: (options: O) => string;
  history?: string[];
  onCopy?: (output: string, options: O) => void;
  specs?: ToolSpecs;
  showHistory?: (options: O) => boolean;
}

export default function TextToolShell<O extends object>({ config, icon, colorClass, loadEngine, defaultOptions, actionLabel, safetyNotice, safetyNoticeTone = "caution", renderCustomInput, renderInputFeedback, renderOptions, renderResult, onResult, copyLabel, downloadLabel, fileName, history = [], onCopy, specs, showHistory }: TextToolShellProps<O>) {
  const [input, setInput] = useState("");
  const [options, setOptions] = useState<O>((defaultOptions ?? {}) as O);
  const [output, setOutput] = useState("");
  const [hasOutput, setHasOutput] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const maxBytes = (config.input.maxSizeMb ?? 1) * 1048576;

  const updateOptions = (next: O) => {
    setOptions(next);
    setError("");
    setOutput("");
    setHasOutput(false);
    setStatus("");
  };

  const run = async () => {
    setBusy(true);
    setError("");
    setOutput("");
    setHasOutput(false);
    setStatus("Processing");
    const controller = new AbortController();
    try {
      const engine = await loadEngine();
      const result = await engine.run(input, options, {
        signal: controller.signal,
        onProgress: (_percent, message) => { if (message) setStatus(message); },
        logger: { info: () => undefined, warn: () => undefined, error: () => undefined },
      });
      if ("error" in result) {
        setError(result.error.message);
        setStatus("Processing failed");
      } else {
        setOutput(result.data);
        setHasOutput(true);
        setStatus("Result ready");
        onResult?.(result.data, options);
      }
    } catch {
      setError("Could not process this text. Please try again.");
      setStatus("Processing failed");
    } finally {
      setBusy(false);
    }
  };

  const copyResult = async () => {
    try {
      await navigator.clipboard.writeText(output);
      toast.success("Result copied");
    } catch {
      toast.error("Clipboard access is unavailable");
    }
  };

  const downloadResult = () => {
    const url = URL.createObjectURL(new Blob([output], { type: config.output.mime }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName?.(options) ?? config.output.fileName;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ToolPageShell
      title={config.name}
      description={config.description}
      icon={icon}
      colorClass={colorClass}
      specs={specs ?? { input: "Text", output: "Text", maxSize: `${config.input.maxSizeMb ?? 1} MB` }}
      nextTools={config.related}
    >
      <div className="space-y-5 py-4">
        <p className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-foreground">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" /> Your content stays on this device.
        </p>
        {safetyNotice && <p role="note" className={`rounded-md border p-3 text-sm text-foreground ${safetyNoticeTone === "info" ? "border-border bg-muted" : "border-destructive bg-destructive/10"}`}>{safetyNotice}</p>}
        {renderOptions?.(options, updateOptions)}
        {renderCustomInput ? renderCustomInput(options, (next) => {
          updateOptions(next);
          setInput("");
        }) : (
          <div className="space-y-2">
            <CodeEditor
              value={input}
              onChange={(value) => {
                if (!isWithinTextLimit(value, maxBytes)) {
                  setOutput("");
                  setHasOutput(false);
                  setError(`Text must be no larger than ${config.input.maxSizeMb ?? 1} MB.`);
                  return;
                }
                setInput(value);
                setError("");
                setOutput("");
                setHasOutput(false);
              }}
              placeholder="Enter or paste text here..."
              label="Text to process"
              language="text"
              minHeight={180}
              maxHeight={420}
              showClearButton
            />
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">Processed locally. Maximum input: {config.input.maxSizeMb ?? 1} MB.</p>
              {input.length > 0 && <Button variant="ghost" size="sm" onClick={() => { setInput(""); setOutput(""); setHasOutput(false); setError(""); }}>Clear</Button>}
            </div>
          </div>
        )}
        {renderInputFeedback?.(input, options)}
        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={run} disabled={busy || (!renderCustomInput && !input.trim())}>
            {busy ? "Processing..." : typeof actionLabel === "function" ? actionLabel(options) : actionLabel ?? `Run ${config.name}`}
          </Button>
        </div>
        <p className="sr-only" aria-live="polite">{status}</p>
        {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>}
        {hasOutput && (
          <section aria-label="Result" className="space-y-3">
            {renderResult ? renderResult(output, options) : <CodeEditor value={output} readOnly label="Result" language="text" minHeight={100} maxHeight={220} showCopyButton={false} />}
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => onCopy ? onCopy(output, options) : void copyResult()}><Copy className="h-4 w-4" aria-hidden="true" /> {copyLabel?.(options) ?? "Copy result"}</Button>
              <Button variant="outline" onClick={downloadResult}><Download className="h-4 w-4" aria-hidden="true" /> {downloadLabel ?? "Download result"}</Button>
            </div>
          </section>
        )}
        {history.length > 0 && (showHistory?.(options) ?? true) && (
          <section aria-label="Recent results" className="space-y-2 border-t border-border pt-4">
            <h2 className="text-xs font-semibold uppercase text-muted-foreground">Recent results</h2>
            <ul className="space-y-1">
              {history.map((value, index) => (
                <li key={`${value}-${index}`} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground">{value}</span>
                  <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Copy recent result ${index + 1}`} onClick={() => onCopy ? onCopy(value, options) : void navigator.clipboard.writeText(value)}><Copy className="h-4 w-4" /></Button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </ToolPageShell>
  );
}