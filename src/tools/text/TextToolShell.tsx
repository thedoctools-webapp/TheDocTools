import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Copy, Download, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import ToolPageShell from "@/components/ToolPageShell";
import CodeEditor from "@/components/CodeEditor";
import { toast } from "sonner";
import type { EngineContext, EngineResult, ToolConfig } from "../types";
import { isWithinTextLimit } from "./textInputLimit";

interface TextEngineOptions { [key: string]: unknown }
interface TextEngine { run: (input: string, options: TextEngineOptions, ctx: EngineContext) => Promise<EngineResult<string>> }

interface TextToolShellProps {
  config: ToolConfig;
  icon: LucideIcon;
  colorClass: string;
  loadEngine: () => Promise<TextEngine>;
  defaultOptions?: TextEngineOptions;
  actionLabel?: string;
  safetyNotice?: string;
}

export default function TextToolShell({ config, icon, colorClass, loadEngine, defaultOptions = {}, actionLabel, safetyNotice }: TextToolShellProps) {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [hasOutput, setHasOutput] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const maxBytes = (config.input.maxSizeMb ?? 1) * 1048576;

  const run = async () => {
    setBusy(true);
    setError("");
    setOutput("");
    setHasOutput(false);
    setStatus("Processing");
    const controller = new AbortController();
    try {
      const engine = await loadEngine();
      const result = await engine.run(input, defaultOptions, {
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
    anchor.download = config.output.fileName;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ToolPageShell
      title={config.name}
      description={config.description}
      icon={icon}
      colorClass={colorClass}
      specs={{ input: "Text", output: "Text", maxSize: `${config.input.maxSizeMb ?? 1} MB` }}
      nextTools={config.related}
    >
      <div className="space-y-5 py-4">
        <p className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-foreground">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" /> Your text stays on this device.
        </p>
        {safetyNotice && <p role="note" className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-foreground">{safetyNotice}</p>}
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
          <p className="text-xs text-muted-foreground">Processed locally. Maximum input: {config.input.maxSizeMb ?? 1} MB.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={run} disabled={busy}>
            {busy ? "Processing..." : actionLabel ?? `Run ${config.name}`}
          </Button>
        </div>
        <p className="sr-only" aria-live="polite">{status}</p>
        {error && <p role="alert" className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p>}
        {hasOutput && (
          <section aria-label="Result" className="space-y-3">
            <CodeEditor value={output} readOnly label="Result" language="text" minHeight={100} maxHeight={220} showCopyButton={false} />
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={copyResult}><Copy className="h-4 w-4" aria-hidden="true" /> Copy result</Button>
              <Button variant="outline" onClick={downloadResult}><Download className="h-4 w-4" aria-hidden="true" /> Download result</Button>
            </div>
          </section>
        )}
      </div>
    </ToolPageShell>
  );
}