import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "UUID Validator",
  slug: "uuid-validator",
  category: "Hash & Security",
  description: "Check whether text is a valid UUID and read its version, variant and built-in time, one per line, on your device.",
  tier: "free",
  keywords: ["uuid", "guid", "validate", "version", "variant", "check"],
  faq: [
    { q: "Which UUID versions are recognised?", a: "Versions 1 to 8, plus the Nil and Max UUIDs. For versions 1, 6 and 7 the time stored inside the UUID is shown." },
    { q: "Which ways of writing a UUID are accepted?", a: "Upper or lower case, with hyphens, without hyphens, in braces, or with a urn:uuid: prefix." },
    { q: "Can I check several at once?", a: "Yes. Put one UUID on each line." },
  ],
  howToSteps: ["Paste one UUID per line", "Run the check", "Read the version, variant and any time value"],
  related: ["uuid-generator", "random-string-generator", "checksum-validator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false },
  output: { mime: "text/plain;charset=utf-8", fileName: "uuid-check.txt" },
};

export default config;
