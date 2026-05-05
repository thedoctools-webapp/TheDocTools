import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const format = (text: string): string => {
  const lines = text.split("\n");
  const out: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { out.push(""); continue; }
    if (line.startsWith("#")) { out.push(line); continue; }
    const eq = line.indexOf("=");
    if (eq < 0) { out.push(`# WARN (no '='): ${line}`); continue; }
    const key = line.slice(0, eq).trim().toUpperCase().replace(/[^A-Z0-9_]/g, "_");
    let val = line.slice(eq + 1).trim();
    if (/\s|#|"|'/.test(val) && !(val.startsWith('"') && val.endsWith('"'))) {
      val = `"${val.replace(/"/g, '\\"')}"`;
    }
    out.push(`${key}=${val}`);
  }
  return out.join("\n");
};

const EnvFileFormatter = () => (
  <DevToolLayout
    title=".env File Formatter"
    description="Normalize and validate .env files (uppercase keys, quote values)"
    icon={Code}
    colorClass="bg-tool-dev-formatter"
    href="/env-file-formatter"
    inputLabel=".env Input"
    outputLabel="Formatted .env"
    inputPlaceholder="api_key=abc 123\ndatabase url=postgres://..."
    actionLabel="Format"
    process={format}
    liveProcess
  />
);

export default EnvFileFormatter;
