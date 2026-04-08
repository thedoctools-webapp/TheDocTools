import { Unlock } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const decode58 = (s: string) => { const a = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"; let num = BigInt(0); for (const c of s) { const i = a.indexOf(c); if (i === -1) return "Invalid Base58"; num = num * 58n + BigInt(i); } const bytes: number[] = []; while (num > 0n) { bytes.unshift(Number(num & 0xFFn)); num = num >> 8n; } return new TextDecoder().decode(new Uint8Array(bytes)); };
const Base58Decoder = () => (<DevToolLayout title="Base58 Decoder" description="Decode Base58 to text" icon={Unlock} colorClass="bg-tool-dev-encoding" href="/base58-decoder" inputLabel="Base58 Text" outputLabel="Decoded" inputPlaceholder="Enter Base58..." actionLabel="Decode" process={decode58} liveProcess />);
export default Base58Decoder;
