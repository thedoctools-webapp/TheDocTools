import { useState } from "react";
import { Hash } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const computeHash = async (text: string, algo: string): Promise<string> => {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest(algo, data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
};

interface ShaGeneratorProps {
  variant: "SHA-1" | "SHA-256" | "SHA-512";
  href: string;
}

const ShaGeneratorPage = ({ variant, href }: ShaGeneratorProps) => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const handleHash = async () => {
    if (!input) { toast.error("Enter text first."); return; }
    const hash = await computeHash(input, variant);
    setOutput(hash);
    toast.success(`${variant} hash generated!`);
  };

  const name = variant.replace("-", "") + " Hash Generator";

  return (
    <ToolPageLayout title={name} description={`Generate ${variant} hash from any text string`} icon={Hash} colorClass="bg-tool-dev-hash">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Enter text to hash..." rows={4} className="font-mono text-sm" />
        <Button onClick={handleHash}>Generate {variant}</Button>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={2} className="font-mono text-sm bg-muted/50 break-all" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy Hash</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Enter text to hash", `Click Generate ${variant}`, "Copy the hash result"]} />
      <FAQSection toolName={name} />
      <RelatedToolsGrid currentToolHref={href} />
    </ToolPageLayout>
  );
};

export const Sha1Generator = () => <ShaGeneratorPage variant="SHA-1" href="/sha1-generator" />;
export const Sha256Generator = () => <ShaGeneratorPage variant="SHA-256" href="/sha256-generator" />;
export const Sha512Generator = () => <ShaGeneratorPage variant="SHA-512" href="/sha512-generator" />;
