import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Query String Builder",
  slug: "query-string-builder",
  category: "Advanced Developer",
  description: "Build a correctly encoded URL query string from a JSON object locally.",
  tier: "free",
  keywords: ["query string", "url", "build", "parameters", "json", "encode", "developer"],
  faq: [
    { q: "Is my data uploaded?", a: "No. The query string is built in your browser and stays on this device." },
    { q: "How are lists handled?", a: "A list repeats the key, so {\"tags\": [\"a\", \"b\"]} becomes ?tags=a&tags=b." },
    { q: "Can I use nested objects?", a: "No. Query strings are flat, so nested objects are reported instead of being turned into unreadable text." },
  ],
  howToSteps: ["Enter a JSON object of keys and values", "Build the query string", "Copy or download the result"],
  related: ["query-string-parser", "url-encoder", "json-validator"],
  privacy: "local",
  input: { accept: "application/json", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "query-string.txt" },
};

export default config;
