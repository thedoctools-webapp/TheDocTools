import { Link } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const JsonToQueryString = () => (
  <DevToolLayout
    title="JSON to Query String"
    description="Convert JSON objects to URL query string parameters"
    icon={Link}
    colorClass="bg-tool-dev-json"
    href="/json-to-query-string"
    inputLabel="JSON Input"
    outputLabel="Query String"
    inputLanguage="json"
    inputPlaceholder='{"name": "John", "age": 30, "city": "NYC"}'
    actionLabel="Convert to Query String"
    process={(input) => {
      const obj = JSON.parse(input);
      const params = new URLSearchParams();
      const addParams = (o: any, prefix = "") => {
        for (const [k, v] of Object.entries(o)) {
          const key = prefix ? `${prefix}[${k}]` : k;
          if (typeof v === "object" && v !== null) addParams(v, key);
          else params.append(key, String(v));
        }
      };
      addParams(obj);
      return "?" + params.toString();
    }}
    showSizeStats
    liveProcess
  />
);

export default JsonToQueryString;
