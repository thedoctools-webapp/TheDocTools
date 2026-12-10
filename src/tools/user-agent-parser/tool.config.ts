import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "User Agent Parser",
  slug: "user-agent-parser",
  category: "Web Utilities",
  description: "Read a browser user agent string: browser, version, engine, operating system and device type.",
  tier: "free",
  keywords: ["user agent","browser","parse","ua","device"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Can it tell Windows 10 from Windows 11?", a: "No. Both send the same text, and the tool says so rather than guessing. Current browsers also hide the real macOS and Android versions." },
    { q: "Is the result proof of the device?", a: "No. A user agent is text the sender chooses and it can be changed." },
  ],
  howToSteps: ["Paste a user agent, or use this browser's own","Read user agent","Copy or download the result"],
  related: ["http-header-parser","url-parser","ip-address-inspector"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "user-agent.txt" },
};

export default config;
