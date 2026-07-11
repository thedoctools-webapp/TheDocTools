import { useState, useCallback, useEffect } from "react";
import { LucideIcon, Download, Zap } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import CodeEditor from "@/components/CodeEditor";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { LiveRegion } from "@/components/a11y/LiveRegion";
import { toast } from "sonner";
import { useProcessingHistory } from "@/hooks/useProcessingHistory";
import { useToolRun } from "@/hooks/useToolRun";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { announce } from "@/lib/toolAnnouncer";

interface DevToolLayoutProps {
  title: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  href: string;
  inputLabel?: string;
  outputLabel?: string;
  inputLanguage?: string;
  outputLanguage?: string;
  inputPlaceholder?: string;
  actionLabel: string;
  process: (input: string) => string | Promise<string>;
  showSizeStats?: boolean;
  howToSteps?: string[];
  children?: React.ReactNode;
  liveProcess?: boolean;
}

const DevToolLayout = ({
  title,
  description,
  icon,
  colorClass,
  href,
  inputLabel = "Input",
  outputLabel = "Output",
  inputLanguage = "text",
  outputLanguage,
  inputPlaceholder = "Paste your text here...",
  actionLabel,
  process,
  showSizeStats = false,
  howToSteps,
  children,
  liveProcess = false,
}: DevToolLayoutProps) => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [realtime, setRealtime] = useState(liveProcess);
  const [processing, setProcessing] = useState(false);
  const { addEntry } = useProcessingHistory(href);
  const toolSlug = href.replace(/^\/+/, "").replace(/\/+$/, "").split("/").pop() || href;
  const { run } = useToolRun(toolSlug);
  const reducedMotion = useReducedMotion();

  const runProcess = useCallback(async (text: string) => {
    if (!text.trim()) { setOutput(""); return; }
    setProcessing(true);
    const result = await run(async () => process(text), {
      bytesIn: new Blob([text]).size,
      errorToast: "Processing failed",
    });
    setProcessing(false);
    if (result !== undefined) {
      setOutput(result);
      if (!realtime) {
        addEntry({ fileName: text.slice(0, 100), resultSize: result.length });
        toast.success("Done!");
        announce(`${title} complete. ${result.length.toLocaleString()} characters ready.`);
      }
    }
  }, [process, realtime, addEntry, run, title]);

  useEffect(() => {
    if (realtime && input.trim()) {
      const delay = reducedMotion ? 400 : 150;
      const timer = setTimeout(() => runProcess(input), delay);
      return () => clearTimeout(timer);
    }
  }, [input, realtime, runProcess, reducedMotion]);

  const handleAction = () => {
    if (!input.trim()) { toast.error("Enter some input first."); return; }
    runProcess(input);
  };

  const handleDownload = () => {
    if (!output) return;
    const blob = new Blob([output], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/\s+/g, "-")}-result.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    setInput("");
    setOutput("");
  };

  return (
    <ToolPageLayout title={title} description={description} icon={icon} colorClass={colorClass}>
      <div className="space-y-4 py-6">
        {/* Realtime toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-muted-foreground" />
            <Label htmlFor="realtime" className="text-sm text-muted-foreground cursor-pointer">Real-time processing</Label>
          </div>
          <Switch id="realtime" checked={realtime} onCheckedChange={setRealtime} />
        </div>

        {/* Input */}
        <CodeEditor
          value={input}
          onChange={setInput}
          label={inputLabel}
          language={inputLanguage}
          placeholder={inputPlaceholder}
          showClearButton
          showStats
          showCopyButton={false}
          minHeight={180}
          maxHeight={400}
        />

        {/* Extra controls (children) */}
        {children}

        {/* Action buttons */}
        {!realtime && (
          <div className="flex items-center gap-2">
            <Button onClick={handleAction} disabled={processing || !input.trim()} aria-label={`${actionLabel}: ${title}`}>
              {processing ? "Processing..." : actionLabel}
            </Button>
            <Button variant="ghost" size="sm" onClick={handleClear} aria-label="Clear input and output">Clear All</Button>
          </div>
        )}

        <LiveRegion>{processing ? `Processing ${title}...` : ""}</LiveRegion>

        {/* Output */}
        {output && (
          <div className="space-y-3">
            <CodeEditor
              value={output}
              readOnly
              label={outputLabel}
              language={outputLanguage || inputLanguage}
              showStats
              showCopyButton
              minHeight={150}
              maxHeight={400}
            />

            {showSizeStats && input && (
              <div className="flex items-center gap-4 text-xs text-muted-foreground bg-muted/30 rounded-lg px-3 py-2">
                <span>Original: <strong className="text-foreground">{input.length.toLocaleString()}</strong> chars</span>
                <span>Result: <strong className="text-foreground">{output.length.toLocaleString()}</strong> chars</span>
                {input.length > 0 && (
                  <span className={output.length < input.length ? "text-success" : "text-muted-foreground"}>
                    {output.length < input.length ? `${Math.round((1 - output.length / input.length) * 100)}% smaller` : `${Math.round((output.length / input.length - 1) * 100)}% larger`}
                  </span>
                )}
              </div>
            )}

            <Button variant="outline" size="sm" onClick={handleDownload} aria-label={`Download ${title} result as text file`}>
              <Download className="h-3.5 w-3.5 mr-1" aria-hidden="true" /> Download
            </Button>
          </div>
        )}
      </div>

      <HowToUseSection steps={howToSteps || [
        `Paste your ${inputLanguage} in the editor`,
        "Toggle real-time mode or click the action button",
        "Copy or download the result",
      ]} />
      <FAQSection toolName={title} />
      <RelatedToolsGrid currentToolHref={href} />
    </ToolPageLayout>
  );
};

export default DevToolLayout;
