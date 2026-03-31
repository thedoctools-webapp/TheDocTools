import { useState, useCallback } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Copy, Download, RotateCcw } from "lucide-react";
import type { ToolConfig, ToolInput } from "@/lib/productivityEngine";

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

  const updateInput = useCallback((key: string, value: any) => {
    setInputs(prev => ({ ...prev, [key]: value }));
  }, []);

  const handleProcess = async () => {
    setLoading(true);
    try {
      const output = await config.process(inputs);
      if (typeof output === "string") {
        setResult(output);
        setHtmlResult(null);
      } else {
        setHtmlResult(output.html);
        setResult(null);
      }
      toast.success("Done!");
    } catch (err) {
      toast.error("Processing failed");
    } finally {
      setLoading(false);
    }
  };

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
        return (
          <Select value={String(inputs[input.key])} onValueChange={v => updateInput(input.key, v)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {input.options?.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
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
        {/* Inputs */}
        <div className="grid gap-4">
          {config.inputs.map(input => (
            <div key={input.key} className="space-y-1.5">
              <Label className="text-sm font-medium">{input.label}</Label>
              {renderInput(input)}
            </div>
          ))}
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          <Button onClick={handleProcess} disabled={loading}>
            {loading ? "Processing..." : config.processLabel || "Process"}
          </Button>
          <Button variant="outline" size="icon" onClick={handleReset} title="Reset">
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>

        {/* Result */}
        {result && (
          <div className="space-y-3">
            <div className="rounded-lg border bg-muted/50 p-4">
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
          <div className="rounded-lg border bg-muted/50 p-4">
            <div dangerouslySetInnerHTML={{ __html: htmlResult }} />
          </div>
        )}
      </div>

      <HowToUseSection steps={[
        "Enter your input data in the fields above",
        "Configure any options or settings",
        `Click "${config.processLabel || "Process"}" to run the tool`,
        "Copy or download your result",
      ]} />
      <FAQSection toolName={config.name} />
      <RelatedToolsGrid currentToolHref={config.href} />
    </ToolPageLayout>
  );
};

export default ProductivityToolPage;
