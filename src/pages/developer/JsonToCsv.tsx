import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const jsonToCsv = (json: any[]): string => {
  if (!json.length) return "";
  const headers = Object.keys(json[0]);
  const rows = json.map(row => headers.map(h => {
    const val = String(row[h] ?? "");
    return val.includes(",") || val.includes('"') || val.includes("\n") ? `"${val.replace(/"/g, '""')}"` : val;
  }).join(","));
  return [headers.join(","), ...rows].join("\n");
};

const convert = (text: string): string => {
  try {
    const parsed = JSON.parse(text);
    return jsonToCsv(Array.isArray(parsed) ? parsed : [parsed]);
  } catch { throw new Error("Invalid JSON. Provide an array of objects."); }
};

const JsonToCsv = () => (
  <DevToolLayout
    title="JSON to CSV"
    description="Convert JSON arrays to CSV format"
    icon={Code}
    colorClass="bg-tool-dev-json"
    href="/json-to-csv"
    inputLabel="JSON"
    outputLabel="CSV"
    inputLanguage="json"
    outputLanguage="csv"
    inputPlaceholder='Paste JSON array, e.g. [{"name":"John","age":30}]'
    actionLabel="Convert to CSV"
    process={convert}
    liveProcess
  />
);

export default JsonToCsv;
