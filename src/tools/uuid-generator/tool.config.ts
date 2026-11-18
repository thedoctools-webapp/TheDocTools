import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "UUID Generator",
  slug: "uuid-generator",
  category: "Hash & Security",
  description: "Generate random version 4 UUIDs with browser cryptography, one or up to 100 at a time.",
  tier: "free",
  keywords: ["uuid", "guid", "v4", "random", "identifier", "generate", "developer"],
  faq: [
    { q: "Are UUIDs generated on a server?", a: "No. Each UUID is made in your browser from secure random values." },
    { q: "Which UUID version is this?", a: "Version 4 (random), the standard choice for unique identifiers." },
    { q: "Should I use a UUID as a password or secret token?", a: "No. UUIDs are identifiers. Use the Password Generator for secrets." },
  ],
  howToSteps: ["Choose how many UUIDs you need", "Generate them", "Copy or download the list"],
  related: ["password-generator", "sha256-generator", "md5-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false },
  output: { mime: "text/plain;charset=utf-8", fileName: "uuids.txt" },
};

export default config;
