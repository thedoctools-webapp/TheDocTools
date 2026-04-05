import { Hash } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const computeHash = async (text: string, algo: string): Promise<string> => {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest(algo, data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
};

interface ShaGeneratorProps {
  variant: "SHA-1" | "SHA-256" | "SHA-512";
  href: string;
}

const ShaGeneratorPage = ({ variant, href }: ShaGeneratorProps) => (
  <DevToolLayout
    title={`${variant.replace("-", "")} Hash Generator`}
    description={`Generate ${variant} hash from any text string`}
    icon={Hash}
    colorClass="bg-tool-dev-hash"
    href={href}
    inputLabel="Input Text"
    outputLabel={`${variant} Hash`}
    inputPlaceholder="Enter text to hash..."
    actionLabel={`Generate ${variant}`}
    process={(text) => computeHash(text, variant)}
    liveProcess
  />
);

export const Sha1Generator = () => <ShaGeneratorPage variant="SHA-1" href="/sha1-generator" />;
export const Sha256Generator = () => <ShaGeneratorPage variant="SHA-256" href="/sha256-generator" />;
export const Sha512Generator = () => <ShaGeneratorPage variant="SHA-512" href="/sha512-generator" />;
