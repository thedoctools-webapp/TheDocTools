import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const toXml = (obj: any, tag = "root", indent = 0): string => {
  const pad = "  ".repeat(indent);
  if (Array.isArray(obj)) return obj.map(item => toXml(item, "item", indent)).join("\n");
  if (typeof obj === "object" && obj !== null) {
    const inner = Object.entries(obj).map(([k, v]) => toXml(v, k, indent + 1)).join("\n");
    return `${pad}<${tag}>\n${inner}\n${pad}</${tag}>`;
  }
  return `${pad}<${tag}>${String(obj).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</${tag}>`;
};

const convert = (text: string): string => {
  try {
    return `<?xml version="1.0" encoding="UTF-8"?>\n${toXml(JSON.parse(text))}`;
  } catch { throw new Error("Invalid JSON"); }
};

const JsonToXml = () => (
  <DevToolLayout
    title="JSON to XML"
    description="Convert JSON data to XML format"
    icon={Code}
    colorClass="bg-tool-dev-json"
    href="/json-to-xml"
    inputLabel="JSON"
    outputLabel="XML"
    inputLanguage="json"
    outputLanguage="xml"
    inputPlaceholder="Paste JSON here..."
    actionLabel="Convert to XML"
    process={convert}
    liveProcess
  />
);

export default JsonToXml;
