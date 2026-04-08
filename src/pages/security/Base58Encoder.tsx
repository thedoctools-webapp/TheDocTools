import { Lock } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";
const encode58 = (t: string) => { const a = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"; const bytes = new TextEncoder().encode(t); let num = BigInt(0); bytes.forEach(b => { num = num * 256n + BigInt(b); }); let r = ""; while (num > 0n) { r = a[Number(num % 58n)] + r; num = num / 58n; } return r || a[0]; };
const Base58Encoder = () => (<DevToolLayout title="Base58 Encoder" description="Encode text to Base58 format" icon={Lock} colorClass="bg-tool-dev-encoding" href="/base58-encoder" inputLabel="Plain Text" outputLabel="Base58 Encoded" inputPlaceholder="Enter text..." actionLabel="Encode" process={encode58} liveProcess showSizeStats />);
export default Base58Encoder;
