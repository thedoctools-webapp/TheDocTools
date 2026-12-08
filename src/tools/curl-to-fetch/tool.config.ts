import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "cURL to Fetch",
  slug: "curl-to-fetch",
  category: "Advanced Developer",
  description: "Convert a cURL command into a JavaScript fetch() call, on your device.",
  tier: "free",
  keywords: ["curl", "fetch", "http", "convert"],
  faq: [
    { q: "Is my data uploaded?", a: "No. Everything runs in your browser and your text stays on this device." },
    { q: "Which parts of the command are converted?", a: "The URL, method, headers, request body, cookies, user agent and basic sign-in (-u) are carried over, and the body keeps its exact spacing and line breaks. Form uploads (-F), --data-urlencode and bodies read from a file are reported instead of guessed. Other options such as -s, -L or -k are ignored." },
  ],
  howToSteps: ["Paste a cURL command", "Convert it", "Copy or download the fetch() code"],
  related: ["json-validator", "url-decoder", "query-string-parser"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/javascript;charset=utf-8", fileName: "fetch.js" },
};

export default config;
