import { useState } from "react";
import { Code } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const JsonValidator = () => {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<{ valid: boolean; message: string } | null>(null);

  const handleValidate = () => {
    if (!input.trim()) { toast.error("Paste JSON first."); return; }
    try {
      JSON.parse(input);
      setResult({ valid: true, message: "✅ Valid JSON" });
      toast.success("Valid JSON!");
    } catch (e: any) {
      setResult({ valid: false, message: `❌ Invalid JSON: ${e.message}` });
      toast.error("Invalid JSON.");
    }
  };

  return (
    <ToolPageLayout title="JSON Validator" description="Validate JSON syntax and find errors instantly" icon={Code} colorClass="bg-tool-dev-json">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => { setInput(e.target.value); setResult(null); }} placeholder="Paste JSON to validate..." rows={10} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={handleValidate}>Validate JSON</Button>
          <Button variant="ghost" size="sm" onClick={() => { setInput(""); setResult(null); }}>Clear</Button>
        </div>
        {result && (
          <div className={`rounded-lg border p-4 text-sm font-medium ${result.valid ? "border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400" : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400"}`}>
            {result.message}
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste your JSON data", "Click Validate JSON", "See validation results instantly"]} />
      <FAQSection toolName="JSON Validator" />
      <RelatedToolsGrid currentToolHref="/json-validator" />
    </ToolPageLayout>
  );
};

export default JsonValidator;
