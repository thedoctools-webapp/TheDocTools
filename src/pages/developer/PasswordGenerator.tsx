import { useState, useCallback } from "react";
import { Lock } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";

const PasswordGenerator = () => {
  const [length, setLength] = useState(16);
  const [uppercase, setUppercase] = useState(true);
  const [lowercase, setLowercase] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [password, setPassword] = useState("");

  const generate = useCallback(() => {
    let chars = "";
    if (uppercase) chars += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (lowercase) chars += "abcdefghijklmnopqrstuvwxyz";
    if (numbers) chars += "0123456789";
    if (symbols) chars += "!@#$%^&*()_+-=[]{}|;:,.<>?";
    if (!chars) { toast.error("Select at least one character type."); return; }
    const arr = new Uint32Array(length);
    crypto.getRandomValues(arr);
    setPassword(Array.from(arr, v => chars[v % chars.length]).join(""));
    toast.success("Password generated!");
  }, [length, uppercase, lowercase, numbers, symbols]);

  return (
    <ToolPageLayout title="Password Generator" description="Generate secure random passwords with custom options" icon={Lock} colorClass="bg-tool-dev-hash">
      <div className="space-y-6 py-6">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>Length: {length}</Label>
          </div>
          <Slider value={[length]} onValueChange={([v]) => setLength(v)} min={4} max={128} step={1} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex items-center gap-2"><Switch checked={uppercase} onCheckedChange={setUppercase} /><Label>Uppercase (A-Z)</Label></div>
          <div className="flex items-center gap-2"><Switch checked={lowercase} onCheckedChange={setLowercase} /><Label>Lowercase (a-z)</Label></div>
          <div className="flex items-center gap-2"><Switch checked={numbers} onCheckedChange={setNumbers} /><Label>Numbers (0-9)</Label></div>
          <div className="flex items-center gap-2"><Switch checked={symbols} onCheckedChange={setSymbols} /><Label>Symbols (!@#$)</Label></div>
        </div>
        <Button onClick={generate} className="w-full">Generate Password</Button>
        {password && (
          <div className="space-y-2">
            <Input value={password} readOnly className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(password); toast.success("Copied!"); }}>Copy Password</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Set password length and character options", "Click Generate Password", "Copy the generated password"]} />
      <FAQSection toolName="Password Generator" />
      <RelatedToolsGrid currentToolHref="/password-generator" />
    </ToolPageLayout>
  );
};

export default PasswordGenerator;
