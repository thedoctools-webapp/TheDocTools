import { Fingerprint } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const HmacGenerator = () => (
  <DevToolLayout
    title="HMAC Generator"
    description="Generate HMAC authentication codes using SHA-256"
    icon={Fingerprint}
    colorClass="bg-tool-dev-hash"
    href="/hmac-generator"
    inputLabel="Message"
    outputLabel="HMAC Output"
    inputPlaceholder="Enter message to sign..."
    actionLabel="Generate HMAC"
    process={async (input) => {
      const key = "secret-key";
      const enc = new TextEncoder();
      const cryptoKey = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const sig = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(input));
      return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, "0")).join("");
    }}
    liveProcess
  />
);

export default HmacGenerator;
