import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const convert = (text: string): string => {
  try {
    JSON.parse(text);
    return btoa(unescape(encodeURIComponent(text)));
  } catch { throw new Error("Invalid JSON"); }
};

const JsonToBase64 = () => (
  <DevToolLayout
    title="JSON to Base64"
    description="Encode JSON data as a Base64 string"
    icon={Code}
    colorClass="bg-tool-dev-json"
    href="/json-to-base64"
    inputLabel="JSON"
    outputLabel="Base64"
    inputLanguage="json"
    inputPlaceholder="Paste JSON here..."
    actionLabel="Encode to Base64"
    process={convert}
    showSizeStats
    liveProcess
  />
);

export default JsonToBase64;
