import { Link } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const parse = (input: string): string => {
  let qs = input.trim();
  if (qs.includes("?")) qs = qs.split("?")[1];
  if (qs.startsWith("?")) qs = qs.slice(1);
  if (!qs) throw new Error("No query string found");
  const params = new URLSearchParams(qs);
  const obj: Record<string, string | string[]> = {};
  for (const [k, v] of params.entries()) {
    if (k in obj) {
      const cur = obj[k];
      obj[k] = Array.isArray(cur) ? [...cur, v] : [cur as string, v];
    } else obj[k] = v;
  }
  return JSON.stringify(obj, null, 2);
};

const QueryStringParser = () => (
  <DevToolLayout
    title="Query String Parser"
    description="Parse URL query strings into structured JSON"
    icon={Link}
    colorClass="bg-tool-dev-web"
    href="/query-string-parser"
    inputLabel="URL or Query String"
    outputLabel="Parsed Parameters"
    outputLanguage="json"
    inputPlaceholder="https://example.com?foo=1&bar=baz&tags=a&tags=b"
    actionLabel="Parse"
    process={parse}
    liveProcess
  />
);

export default QueryStringParser;
