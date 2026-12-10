import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "MIME Type Finder",
  slug: "mime-type-finder",
  category: "Web Utilities",
  description: "Find the media (MIME) type for a file extension, or the extensions that use a media type.",
  tier: "free",
  keywords: ["mime","media type","content-type","file extension"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Does it cover every type?", a: "No. It covers common web, document, image, audio, video and font files. It tells you when an extension is not in its list instead of guessing." },
    { q: "Why does .ts show a video type?", a: "video/mp2t is the type for MPEG transport streams. TypeScript files share the extension but have no media type of their own." },
  ],
  howToSteps: ["Type an extension such as png, a file name, or a type such as image/png","Find type","Leave the box empty to list everything"],
  related: ["http-header-parser","http-status-lookup","url-parser"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "mime-type.txt" },
};

export default config;
