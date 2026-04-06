import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const yamlToJson = (yaml: string): string => {
  const lines = yaml.split("\n");
  const result: Record<string, any> = {};
  let currentKey = "";
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = trimmed.match(/^([^:]+):\s*(.*)$/);
    if (match) {
      const key = match[1].trim();
      let value: any = match[2].trim();
      if (value === "") value = null;
      else if (value === "true") value = true;
      else if (value === "false") value = false;
      else if (value === "null") value = null;
      else if (!isNaN(Number(value)) && value !== "") value = Number(value);
      else if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
        value = value.slice(1, -1);
      result[key] = value;
      currentKey = key;
    }
  }
  return JSON.stringify(result, null, 2);
};

const YamlToJson = () => (
  <DevToolLayout
    title="YAML to JSON Converter"
    description="Convert YAML data to JSON format"
    icon={Code}
    colorClass="bg-tool-dev-json"
    href="/yaml-to-json"
    inputLabel="YAML Input"
    outputLabel="JSON Output"
    inputLanguage="yaml"
    outputLanguage="json"
    inputPlaceholder="name: John\nage: 30\ncity: NYC"
    actionLabel="Convert to JSON"
    process={yamlToJson}
    showSizeStats
    liveProcess
  />
);

export default YamlToJson;
