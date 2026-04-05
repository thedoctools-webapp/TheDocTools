import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const validate = (text: string): string => {
  try {
    JSON.parse(text);
    return "✅ Valid JSON\n\n" + JSON.stringify(JSON.parse(text), null, 2);
  } catch (e: any) {
    return `❌ Invalid JSON\n\nError: ${e.message}`;
  }
};

const JsonValidator = () => (
  <DevToolLayout
    title="JSON Validator"
    description="Validate JSON syntax and find errors instantly"
    icon={Code}
    colorClass="bg-tool-dev-json"
    href="/json-validator"
    inputLabel="JSON Input"
    outputLabel="Validation Result"
    inputLanguage="json"
    inputPlaceholder="Paste JSON to validate..."
    actionLabel="Validate JSON"
    process={validate}
    liveProcess
  />
);

export default JsonValidator;
