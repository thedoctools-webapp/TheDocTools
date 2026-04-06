import { Lock } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const XorEncrypt = () => (
  <DevToolLayout
    title="XOR Encrypt/Decrypt"
    description="Encrypt or decrypt text using XOR cipher with a key"
    icon={Lock}
    colorClass="bg-tool-dev-hash"
    href="/xor-encrypt"
    inputLabel="Text Input"
    outputLabel="XOR Result (hex)"
    inputPlaceholder="Enter text to XOR encrypt..."
    actionLabel="XOR Encrypt"
    process={(input) => {
      const key = "secretkey";
      const result: string[] = [];
      for (let i = 0; i < input.length; i++) {
        const xored = input.charCodeAt(i) ^ key.charCodeAt(i % key.length);
        result.push(xored.toString(16).padStart(2, "0"));
      }
      return result.join(" ");
    }}
    liveProcess
  />
);

export default XorEncrypt;
