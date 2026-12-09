import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Random Password List",
  slug: "random-password-list",
  category: "Hash & Security",
  description: "Generate a list of up to 100 secure random passwords of the length you choose, with browser cryptography.",
  tier: "free",
  keywords: ["password", "list", "bulk", "generate", "secure", "random"],
  faq: [
    { q: "What do the passwords contain?", a: "Each password has at least one upper-case letter, one lower-case letter, one digit and one symbol." },
    { q: "Are the passwords generated on a server?", a: "No. They are made in your browser from its secure random source and are not uploaded or saved." },
    { q: "Can I choose the character types?", a: "Use the Password Generator for that. It also makes passphrases." },
  ],
  howToSteps: ["Choose how many passwords and their length", "Generate the list", "Copy or download it"],
  related: ["password-generator", "password-strength-analyzer", "secure-token-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false },
  output: { mime: "text/plain;charset=utf-8", fileName: "password-list.txt" },
};

export default config;
