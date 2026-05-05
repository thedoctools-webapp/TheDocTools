import { Terminal } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const convert = (cmd: string): string => {
  const src = cmd.trim().replace(/\\\n/g, " ").replace(/\s+/g, " ");
  if (!src.toLowerCase().startsWith("curl")) throw new Error("Command must start with 'curl'");
  // tokenize respecting quotes
  const tokens: string[] = [];
  const re = /'([^']*)'|"([^"]*)"|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) tokens.push(m[1] ?? m[2] ?? m[3]);
  let url = "";
  let method = "GET";
  const headers: Record<string, string> = {};
  let body: string | null = null;
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "-X" || t === "--request") method = tokens[++i].toUpperCase();
    else if (t === "-H" || t === "--header") {
      const h = tokens[++i];
      const idx = h.indexOf(":");
      if (idx > 0) headers[h.slice(0, idx).trim()] = h.slice(idx + 1).trim();
    } else if (t === "-d" || t === "--data" || t === "--data-raw" || t === "--data-binary") {
      body = tokens[++i];
      if (method === "GET") method = "POST";
    } else if (!t.startsWith("-")) url = t;
  }
  if (!url) throw new Error("Could not find URL in curl command");
  const opts: any = { method };
  if (Object.keys(headers).length) opts.headers = headers;
  if (body !== null) opts.body = body;
  const optsStr = JSON.stringify(opts, null, 2);
  return `fetch(${JSON.stringify(url)}, ${optsStr})\n  .then(res => res.json())\n  .then(data => console.log(data))\n  .catch(err => console.error(err));`;
};

const CurlToFetch = () => (
  <DevToolLayout
    title="cURL to Fetch"
    description="Convert cURL commands into JavaScript fetch() calls"
    icon={Terminal}
    colorClass="bg-tool-dev-web"
    href="/curl-to-fetch"
    inputLabel="cURL Command"
    outputLabel="JavaScript fetch()"
    outputLanguage="javascript"
    inputPlaceholder='curl -X POST https://api.example.com/users -H "Content-Type: application/json" -d "{\\"name\\":\\"Alice\\"}"'
    actionLabel="Convert"
    process={convert}
    liveProcess
  />
);

export default CurlToFetch;
