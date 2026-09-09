import { useState, useCallback, useEffect } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Copy, Download, RotateCcw, ArrowUpDown, Zap } from "lucide-react";
import type { ToolConfig, ToolInput } from "@/lib/productivityEngine";
import { useToolRun } from "@/hooks/useToolRun";

interface ProductivityToolPageProps {
  config: ToolConfig;
}

const ProductivityToolPage = ({ config }: ProductivityToolPageProps) => {
  const [inputs, setInputs] = useState<Record<string, any>>(() => {
    const defaults: Record<string, any> = {};
    config.inputs.forEach(i => { defaults[i.key] = i.defaultValue ?? ""; });
    return defaults;
  });
  const [result, setResult] = useState<string | null>(null);
  const [htmlResult, setHtmlResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [liveMode, setLiveMode] = useState(false);

  const updateInput = useCallback((key: string, value: any) => {
    setInputs(prev => ({ ...prev, [key]: value }));
  }, []);

  const toolSlug = config.href.replace(/^\/+/, "").replace(/\/+$/, "").split("/").pop() || config.href;
  const { run } = useToolRun(toolSlug);

  const runProcess = useCallback(async () => {
    setLoading(true);
    const output = await run(async () => config.process(inputs), {
      bytesIn: new Blob([JSON.stringify(inputs)]).size,
      errorToast: liveMode ? undefined : "Processing failed",
    });
    setLoading(false);
    if (output !== undefined) {
      if (typeof output === "string") {
        setResult(output);
        setHtmlResult(null);
      } else {
        setHtmlResult(output.html);
        setResult(null);
      }
      if (!liveMode) toast.success("Done!");
    }
  }, [config, inputs, liveMode, run]);

  // Live mode: auto-process on input change
  useEffect(() => {
    if (!liveMode) return;
    const hasInput = config.inputs.some(i => {
      const v = inputs[i.key];
      return v !== "" && v !== undefined && v !== null;
    });
    if (!hasInput) return;
    const timer = setTimeout(runProcess, 200);
    return () => clearTimeout(timer);
  }, [inputs, liveMode, runProcess, config.inputs]);

  const handleProcess = () => runProcess();

  const handleCopy = () => {
    if (result) {
      navigator.clipboard.writeText(result);
      toast.success("Copied to clipboard!");
    }
  };

  const handleDownload = () => {
    if (result) {
      const blob = new Blob([result], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${config.name.toLowerCase().replace(/\s+/g, "-")}-result.txt`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const handleReset = () => {
    const defaults: Record<string, any> = {};
    config.inputs.forEach(i => { defaults[i.key] = i.defaultValue ?? ""; });
    setInputs(defaults);
    setResult(null);
    setHtmlResult(null);
  };

  // Detect if this is a converter tool (has from/to select inputs)
  const isConverter = config.inputs.some(i => i.key === "from") && config.inputs.some(i => i.key === "to");

  const handleSwap = () => {
    if (isConverter) {
      const from = inputs.from;
      const to = inputs.to;
      setInputs(prev => ({ ...prev, from: to, to: from }));
    }
  };

  const renderInput = (input: ToolInput) => {
    switch (input.type) {
      case "textarea":
        return (
          <Textarea
            value={inputs[input.key] || ""}
            onChange={e => updateInput(input.key, e.target.value)}
            placeholder={input.placeholder}
            rows={5}
            className="font-mono text-sm"
          />
        );
      case "select":
        // Radix reserves an empty string for clearing the selection. Preserve
        // tools that intentionally use "" as an option (for example, no text
        // separator) through a private sentinel value.
        const emptyOptionValue = "__doctools_empty_option__";
        const selectValue = String(inputs[input.key]) === "" ? emptyOptionValue : String(inputs[input.key]);
        return (
          <Select
            value={selectValue}
            onValueChange={v => updateInput(input.key, v === emptyOptionValue ? "" : v)}
          >
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {input.options?.map(o => (
                <SelectItem key={`${input.key}-${o.label}-${o.value}`} value={o.value === "" ? emptyOptionValue : o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      case "color":
        return (
          <div className="flex items-center gap-2">
            <input type="color" value={inputs[input.key] || "#000000"} onChange={e => updateInput(input.key, e.target.value)} className="w-10 h-10 rounded border cursor-pointer" />
            <Input value={inputs[input.key] || ""} onChange={e => updateInput(input.key, e.target.value)} className="font-mono text-sm w-32" />
          </div>
        );
      case "number":
        return (
          <Input
            type="number"
            value={inputs[input.key] ?? ""}
            onChange={e => updateInput(input.key, e.target.value)}
            min={input.min}
            max={input.max}
            step={input.step}
          />
        );
      default:
        return (
          <Input
            type="text"
            value={inputs[input.key] || ""}
            onChange={e => updateInput(input.key, e.target.value)}
            placeholder={input.placeholder}
          />
        );
    }
  };

  return (
    <ToolPageLayout title={config.name} description={config.description} icon={config.icon} colorClass={config.colorClass}>
      <div className="space-y-6 py-6">
        {/* Live mode toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-muted-foreground" />
            <Label htmlFor="live-mode" className="text-sm text-muted-foreground cursor-pointer">Live preview</Label>
          </div>
          <Switch id="live-mode" checked={liveMode} onCheckedChange={setLiveMode} />
        </div>

        {/* Inputs */}
        <div className="grid gap-4">
          {config.inputs.map((input, idx) => (
            <div key={input.key} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">{input.label}</Label>
                {/* Swap button between from/to */}
                {isConverter && input.key === "from" && (
                  <Button variant="ghost" size="sm" className="h-7 px-2" onClick={handleSwap} title="Swap from/to">
                    <ArrowUpDown className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
              {renderInput(input)}
            </div>
          ))}
        </div>

        {/* Action buttons */}
        {!liveMode && (
          <div className="flex items-center gap-2">
            <Button onClick={handleProcess} disabled={loading}>
              {loading ? "Processing..." : config.processLabel || "Process"}
            </Button>
            <Button variant="outline" size="icon" onClick={handleReset} aria-label="Reset" title="Reset">
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Result */}
        {result && (
          <div className="space-y-3">
            <div className="rounded-xl border bg-muted/30 p-4 backdrop-blur-sm">
              <pre className="whitespace-pre-wrap text-sm font-mono">{result}</pre>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={handleCopy}>
                <Copy className="h-3.5 w-3.5 mr-1" /> Copy
              </Button>
              <Button variant="secondary" size="sm" onClick={handleDownload}>
                <Download className="h-3.5 w-3.5 mr-1" /> Download
              </Button>
            </div>
          </div>
        )}

        {htmlResult && (
          <div className="rounded-xl border bg-muted/30 p-4 backdrop-blur-sm">
            <div dangerouslySetInnerHTML={{ __html: htmlResult }} />
          </div>
        )}
      </div>

      <HowToUseSection steps={[
        "Enter your input data in the fields above",
        "Toggle live preview for instant results",
        `Click "${config.processLabel || "Process"}" to run the tool`,
        "Copy or download your result",
      ]} />
      <FAQSection toolName={config.name} />
      <RelatedToolsGrid currentToolHref={config.href} />
    </ToolPageLayout>
  );
};

export default ProductivityToolPage;
