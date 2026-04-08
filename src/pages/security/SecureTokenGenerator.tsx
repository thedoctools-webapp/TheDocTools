import { Key } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const SecureTokenGenerator = () => (<DevToolLayout title="Secure Token Generator" description="Generate cryptographically secure tokens" icon={Key} colorClass="bg-tool-dev-hash" href="/secure-token-generator" inputLabel="Token Length" outputLabel="Generated Token" inputPlaceholder="64" actionLabel="Generate"
  process={(input) => {
    const len = Math.min(Math.max(parseInt(input) || 64, 8), 512);
    const bytes = crypto.getRandomValues(new Uint8Array(len));
    const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
    const urlSafe = btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
    return `Token (Hex, ${len * 2} chars):\n${hex}\n\nToken (URL-safe Base64):\n${urlSafe}`;
  }} />);
export default SecureTokenGenerator;
