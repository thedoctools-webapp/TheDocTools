import { KeyRound } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const SaltGenerator = () => (<DevToolLayout title="Salt Generator" description="Generate random cryptographic salt values" icon={KeyRound} colorClass="bg-tool-dev-hash" href="/salt-generator" inputLabel="Salt Length (bytes)" outputLabel="Generated Salt" inputPlaceholder="32" actionLabel="Generate"
  process={(input) => {
    const len = Math.min(Math.max(parseInt(input) || 32, 4), 256);
    const bytes = crypto.getRandomValues(new Uint8Array(len));
    const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("");
    const base64 = btoa(String.fromCharCode(...bytes));
    return `Length: ${len} bytes\n\nHex:\n${hex}\n\nBase64:\n${base64}`;
  }} />);
export default SaltGenerator;
