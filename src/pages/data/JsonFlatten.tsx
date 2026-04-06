import { Layers } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const JsonFlatten = () => (
  <DevToolLayout
    title="JSON Flatten Tool"
    description="Flatten nested JSON objects into dot-notation keys"
    icon={Layers}
    colorClass="bg-tool-dev-json"
    href="/json-flatten"
    inputLabel="Nested JSON"
    outputLabel="Flattened JSON"
    inputLanguage="json"
    outputLanguage="json"
    inputPlaceholder='{"user": {"name": {"first": "John"}}}'
    actionLabel="Flatten JSON"
    process={(input) => {
      const flatten = (obj: any, prefix = "", result: Record<string, any> = {}): Record<string, any> => {
        for (const [k, v] of Object.entries(obj)) {
          const key = prefix ? `${prefix}.${k}` : k;
          if (typeof v === "object" && v !== null && !Array.isArray(v)) {
            flatten(v, key, result);
          } else {
            result[key] = v;
          }
        }
        return result;
      };
      return JSON.stringify(flatten(JSON.parse(input)), null, 2);
    }}
    showSizeStats
    liveProcess
  />
);

export default JsonFlatten;
