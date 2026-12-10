import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "File Integrity Checker",
  slug: "file-integrity-checker",
  category: "Security Tools",
  description: "Compute the SHA-256, SHA-512, SHA-1 and MD5 checksums of any file and compare them with a checksum you were given.",
  tier: "free",
  keywords: ["file", "integrity", "checksum", "hash", "sha256", "sha512", "md5", "verify"],
  faq: [
    { q: "Is my file uploaded?", a: "No. The file is read in your browser and never leaves your device." },
    { q: "How do I check a download?", a: "Add the file, paste the checksum published by its maker and run the check. The tool recognises MD5, SHA-1, SHA-256 or SHA-512 from the length and answers MATCH or NO MATCH." },
    { q: "What does a match prove?", a: "That your file is byte for byte the file the checksum was made from. It does not prove who published the checksum, so take it from a source you trust." },
    { q: "Which checksum should I compare?", a: "SHA-256 or SHA-512 when you can choose. MD5 and SHA-1 are shown for older published values; they can catch a damaged download but not a deliberately crafted file." },
    { q: "Can I use this for text?", a: "Use the Checksum Validator for typed or pasted text." },
  ],
  howToSteps: ["Add one file", "Optionally paste the checksum you expect", "Press Compute checksums and read the result, or download it as CSV"],
  related: ["checksum-validator", "sha256-generator", "md5-generator"],
  privacy: "local",
  input: { accept: "*", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 250 },
  output: { mime: "text/csv", fileName: "checksums.csv" },
};

export default config;
