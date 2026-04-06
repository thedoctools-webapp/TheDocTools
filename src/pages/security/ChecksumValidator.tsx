import { ShieldCheck } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const ChecksumValidator = () => (
  <DevToolLayout
    title="Checksum Validator"
    description="Generate and validate MD5, SHA-1, SHA-256 checksums for text"
    icon={ShieldCheck}
    colorClass="bg-tool-dev-hash"
    href="/checksum-validator"
    inputLabel="Input Text"
    outputLabel="Checksums"
    inputPlaceholder="Enter text to compute checksums..."
    actionLabel="Generate Checksums"
    process={async (input) => {
      const enc = new TextEncoder().encode(input);
      const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", enc))).map(b => b.toString(16).padStart(2, "0")).join("");
      const sha1 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-1", enc))).map(b => b.toString(16).padStart(2, "0")).join("");
      return `SHA-256:\n${sha256}\n\nSHA-1:\n${sha1}\n\nLength: ${input.length} characters`;
    }}
    liveProcess
  />
);

export default ChecksumValidator;
