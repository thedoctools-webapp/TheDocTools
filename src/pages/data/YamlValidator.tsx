import { FileCheck } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const YamlValidator = () => (<DevToolLayout title="YAML Validator" description="Validate YAML syntax" icon={FileCheck} colorClass="bg-tool-dev-json" href="/yaml-validator" inputLabel="YAML" outputLabel="Result" inputPlaceholder="name: John\nage: 30" actionLabel="Validate"
  process={async (input) => {
    try {
      const jsYaml = await import("js-yaml");
      const parsed = jsYaml.load(input);
      return `✅ Valid YAML\n\nParsed as JSON:\n${JSON.stringify(parsed, null, 2)}`;
    } catch (e: any) { return `❌ Invalid YAML\n\n${e.message}`; }
  }} liveProcess />);
export default YamlValidator;
