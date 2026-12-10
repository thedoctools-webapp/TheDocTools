import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "HTTP Status Lookup",
  slug: "http-status-lookup",
  category: "Web Utilities",
  description: "Look up any registered HTTP status code by number, class or keyword and read what it means.",
  tier: "free",
  keywords: ["http","status","code","404","redirect","error"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Which codes are listed?", a: "Every code in the official IANA registry, with today's names. Codes that only some servers use, such as 499 or 520, are not registered and the tool says so." },
    { q: "Is 418 a real status?", a: "No. It comes from an April Fools' document and the registry marks it as unused." },
  ],
  howToSteps: ["Type a code such as 404, a class such as 4xx, or a word such as redirect","Look up","Leave the box empty to list every code"],
  related: ["http-header-parser","url-parser","mime-type-finder"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "http-status.txt" },
};

export default config;
