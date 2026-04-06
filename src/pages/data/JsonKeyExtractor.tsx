import { Key } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const JsonKeyExtractor = () => (
  <DevToolLayout
    title="JSON Key Extractor"
    description="Extract all keys from a JSON object recursively"
    icon={Key}
    colorClass="bg-tool-dev-json"
    href="/json-key-extractor"
    inputLabel="JSON Input"
    outputLabel="Extracted Keys"
    inputLanguage="json"
    inputPlaceholder='{"name": "John", "address": {"city": "NYC"}}'
    actionLabel="Extract Keys"
    process={(input) => {
      const extractKeys = (obj: any, prefix = ""): string[] => {
        const keys: string[] = [];
        if (typeof obj === "object" && obj !== null) {
          for (const [k, v] of Object.entries(obj)) {
            const path = prefix ? `${prefix}.${k}` : k;
            keys.push(path);
            if (typeof v === "object" && v !== null && !Array.isArray(v)) {
              keys.push(...extractKeys(v, path));
            }
          }
        }
        return keys;
      };
      const parsed = JSON.parse(input);
      return extractKeys(parsed).join("\n");
    }}
    showSizeStats
    liveProcess
  />
);

export default JsonKeyExtractor;
