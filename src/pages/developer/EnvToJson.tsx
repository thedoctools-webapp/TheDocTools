import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const convert = (text: string): string => {
  const obj: Record<string, string> = {};
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const k = line.slice(0, eq).trim();
    let v = line.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    obj[k] = v;
  }
  return JSON.stringify(obj, null, 2);
};

const EnvToJson = () => (
  <DevToolLayout
    title=".env to JSON"
    description="Convert .env files into JSON configuration"
    icon={Code}
    colorClass="bg-tool-dev-json"
    href="/env-to-json"
    inputLabel=".env"
    outputLabel="JSON"
    outputLanguage="json"
    inputPlaceholder="API_KEY=abc123\nDB_URL=postgres://..."
    actionLabel="Convert"
    process={convert}
    liveProcess
  />
);

export default EnvToJson;
