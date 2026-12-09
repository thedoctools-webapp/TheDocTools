import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Password Strength Analyzer",
  slug: "password-strength-analyzer",
  category: "Hash & Security",
  description: "Estimate how hard a password is to guess and see what weakens it, without the password leaving your device.",
  tier: "free",
  keywords: ["password", "strength", "check", "analyze", "entropy", "security"],
  faq: [
    { q: "Is my password sent anywhere?", a: "No. It is analyzed in your browser, and the report you can copy or download does not contain it." },
    { q: "How is strength estimated?", a: "From length and character variety, lowered for common passwords, repeats, runs such as abc or 123, keyboard rows and years." },
    { q: "Does a Strong result mean the password is safe?", a: "Not by itself. The tool cannot detect names, dictionary words or passwords from data leaks, and a password is only safe if it is used on one site." },
  ],
  howToSteps: ["Type or paste a password", "Analyze it", "Read the findings and suggestions"],
  related: ["password-generator", "secure-token-generator", "salt-generator"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false },
  output: { mime: "text/plain;charset=utf-8", fileName: "password-strength.txt" },
};

export default config;
