import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Query String Parser",
  slug: "query-string-parser",
  category: "Advanced Developer",
  description: "Turn a URL or query string into readable JSON locally. Repeated keys become lists.",
  tier: "free",
  keywords: ["query string", "url", "parse", "parameters", "json", "developer"],
  faq: [
    { q: "Is my URL uploaded?", a: "No. Parsing runs in your browser and the URL stays on this device." },
    { q: "What happens to repeated keys?", a: "Repeated keys such as tags=a&tags=b become a list, in the order they appear." },
    { q: "Is the part after # included?", a: "No. The fragment after # is not part of the query string and is ignored." },
  ],
  howToSteps: ["Paste a full URL or just the query string", "Parse it into JSON", "Copy or download the parameters"],
  related: ["query-string-builder", "url-decoder", "json-validator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "application/json;charset=utf-8", fileName: "query-parameters.json" },
};

export default config;
