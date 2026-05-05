import { Link } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const build = (input: string): string => {
  let obj: any;
  try { obj = JSON.parse(input); } catch { throw new Error("Input must be valid JSON"); }
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) {
    if (Array.isArray(v)) v.forEach(x => params.append(k, String(x)));
    else params.append(k, String(v));
  }
  return "?" + params.toString();
};

const QueryStringBuilder = () => (
  <DevToolLayout
    title="Query String Builder"
    description="Build URL query strings from JSON input"
    icon={Link}
    colorClass="bg-tool-dev-web"
    href="/query-string-builder"
    inputLabel="JSON Object"
    outputLabel="Query String"
    inputLanguage="json"
    inputPlaceholder='{"page": 2, "tags": ["a", "b"], "q": "hello world"}'
    actionLabel="Build"
    process={build}
    liveProcess
  />
);

export default QueryStringBuilder;
