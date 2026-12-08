import { Globe } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
import { parseJsonLossless, stringifyJsonLossless } from "@/tools/shared/jsonText";

interface Spec { method?: string; url: string; headers?: Record<string,string>; body?: any; }

const build = (input: string): string => {
  let spec: Spec;
  try { spec = parseJsonLossless(input) as Spec; } catch { throw new Error("Input must be JSON: { method, url, headers, body }"); }
  if (!spec.url) throw new Error("'url' is required");
  const method = (spec.method || "GET").toUpperCase();
  const headers = spec.headers || {};
  const bodyStr = spec.body !== undefined
    ? (typeof spec.body === "string" ? spec.body : stringifyJsonLossless(spec.body))
    : null;

  // cURL
  let curl = `curl -X ${method} '${spec.url}'`;
  for (const [k, v] of Object.entries(headers)) curl += ` \\\n  -H '${k}: ${v}'`;
  if (bodyStr) curl += ` \\\n  -d '${bodyStr.replace(/'/g, "'\\''")}'`;

  // fetch
  const opts: any = { method };
  if (Object.keys(headers).length) opts.headers = headers;
  if (bodyStr) opts.body = bodyStr;
  const fetchCode = `fetch(${JSON.stringify(spec.url)}, ${JSON.stringify(opts, null, 2)})`;

  // raw HTTP
  const u = new URL(spec.url);
  let raw = `${method} ${u.pathname}${u.search} HTTP/1.1\nHost: ${u.host}\n`;
  for (const [k, v] of Object.entries(headers)) raw += `${k}: ${v}\n`;
  if (bodyStr) raw += `Content-Length: ${bodyStr.length}\n\n${bodyStr}`;

  return `# cURL\n${curl}\n\n# JavaScript fetch\n${fetchCode}\n\n# Raw HTTP\n${raw}`;
};

const HttpRequestBuilder = () => (
  <DevToolLayout
    title="HTTP Request Builder"
    description="Generate cURL, fetch, and raw HTTP from a JSON spec"
    icon={Globe}
    colorClass="bg-role-dev"
    href="/http-request-builder"
    inputLabel="Request Spec (JSON)"
    outputLabel="Generated Requests"
    inputLanguage="json"
    inputPlaceholder='{"method":"POST","url":"https://api.example.com/users","headers":{"Authorization":"Bearer xyz"},"body":{"name":"Alice"}}'
    actionLabel="Build"
    process={build}
    liveProcess
  />
);

export default HttpRequestBuilder;
