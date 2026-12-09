import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "Checksum Validator",
  slug: "checksum-validator",
  category: "Hash & Security",
  description: "Compute MD5, SHA-1, SHA-256 and SHA-512 checksums of text and compare them with a checksum you already have, on your device.",
  tier: "free",
  keywords: ["checksum", "validate", "verify", "md5", "sha1", "sha256", "sha512", "compare"],
  faq: [
    { q: "How does the comparison work?", a: "Paste the checksum you were given. The tool recognises MD5, SHA-1, SHA-256 or SHA-512 from its length and tells you whether your text produces the same value." },
    { q: "Why does my text not match?", a: "Every character counts, including spaces and line breaks at the end. The text is hashed exactly as entered, as UTF-8." },
    { q: "Is my text uploaded?", a: "No. Checksums are computed in your browser." },
    { q: "Can I use this for files?", a: "This tool hashes text. Use the File Integrity Checker for files." },
  ],
  howToSteps: ["Enter or paste your text", "Optionally paste the checksum you expect", "Compute, then read the match result and copy or download the checksums"],
  related: ["sha256-generator", "md5-generator", "file-integrity-checker"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false },
  output: { mime: "text/plain;charset=utf-8", fileName: "checksums.txt" },
};

export default config;
