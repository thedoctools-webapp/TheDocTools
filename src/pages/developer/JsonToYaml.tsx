import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const toYaml = (obj: any, indent = 0): string => {
  const pad = "  ".repeat(indent);
  if (obj === null || obj === undefined) return "null";
  if (typeof obj === "string") return obj.includes("\n") || obj.includes(":") ? `"${obj.replace(/"/g, '\\"')}"` : obj;
  if (typeof obj !== "object") return String(obj);
  if (Array.isArray(obj)) return obj.map(item => `${pad}- ${toYaml(item, indent + 1).trimStart()}`).join("\n");
  return Object.entries(obj).map(([k, v]) => {
    const val = toYaml(v, indent + 1);
    return typeof v === "object" && v !== null ? `${pad}${k}:\n${val}` : `${pad}${k}: ${val}`;
  }).join("\n");
};

const convert = (text: string): string => {
  try { return toYaml(JSON.parse(text)); }
  catch { throw new Error("Invalid JSON"); }
};

const JsonToYaml = () => (
  <DevToolLayout
    title="JSON to YAML"
    description="Convert JSON data to YAML format"
    icon={Code}
    colorClass="bg-tool-dev-json"
    href="/json-to-yaml"
    inputLabel="JSON"
    outputLabel="YAML"
    inputLanguage="json"
    outputLanguage="yaml"
    inputPlaceholder="Paste JSON here..."
    actionLabel="Convert to YAML"
    process={convert}
    liveProcess
  />
);

export default JsonToYaml;
