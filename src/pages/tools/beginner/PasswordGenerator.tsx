import { useState, useCallback } from "react";
import { Key, Copy, Check, RefreshCw } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const PasswordGenerator = () => {
  const [length, setLength] = useState(16);
  const [includeUppercase, setIncludeUppercase] = useState(true);
  const [includeLowercase, setIncludeLowercase] = useState(true);
  const [includeNumbers, setIncludeNumbers] = useState(true);
  const [includeSymbols, setIncludeSymbols] = useState(true);
  const [password, setPassword] = useState("");
  const [copied, setCopied] = useState(false);

  const generatePassword = useCallback(() => {
    let chars = "";
    if (includeUppercase) chars += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (includeLowercase) chars += "abcdefghijklmnopqrstuvwxyz";
    if (includeNumbers) chars += "0123456789";
    if (includeSymbols) chars += "!@#$%^&*()_+-=[]{}|;:,.<>?";

    if (!chars) {
      toast.error("Please select at least one character type");
      return;
    }

    let newPassword = "";
    for (let i = 0; i < length; i++) {
      newPassword += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(newPassword);
    setCopied(false);
  }, [length, includeUppercase, includeLowercase, includeNumbers, includeSymbols]);

  const copyPassword = async () => {
    if (!password) return;
    await navigator.clipboard.writeText(password);
    setCopied(true);
    toast.success("Password copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  const getStrength = () => {
    let strength = 0;
    if (length >= 12) strength++;
    if (length >= 16) strength++;
    if (includeUppercase && includeLowercase) strength++;
    if (includeNumbers) strength++;
    if (includeSymbols) strength++;

    if (strength <= 2) return { label: "Weak", color: "bg-red-500", width: "33%" };
    if (strength <= 3) return { label: "Medium", color: "bg-yellow-500", width: "66%" };
    return { label: "Strong", color: "bg-green-500", width: "100%" };
  };

  const strength = getStrength();

  return (
    <UtilityToolLayout
      title="Password Generator"
      description="Generate secure passwords with custom options"
      icon={Key}
      colorClass="bg-rose-500"
    >
      <div className="max-w-lg mx-auto space-y-6">
        <div className="rounded-xl border bg-card p-6 space-y-6">
          <div className="relative">
            <div className="flex items-center gap-2 rounded-lg bg-muted p-4 font-mono text-lg break-all">
              {password || <span className="text-muted-foreground">Click generate to create password</span>}
            </div>
            {password && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-2 top-1/2 -translate-y-1/2"
                onClick={copyPassword}
              >
                {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
              </Button>
            )}
          </div>

          {password && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Strength</span>
                <span className={cn(strength.color === "bg-red-500" ? "text-red-500" : strength.color === "bg-yellow-500" ? "text-yellow-500" : "text-green-500")}>
                  {strength.label}
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className={cn("h-full transition-all", strength.color)} style={{ width: strength.width }} />
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between">
                <Label>Password Length</Label>
                <span className="text-sm text-muted-foreground">{length} characters</span>
              </div>
              <Slider
                value={[length]}
                onValueChange={([val]) => setLength(val)}
                min={8}
                max={64}
                step={1}
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="uppercase">Uppercase (A-Z)</Label>
                <Switch id="uppercase" checked={includeUppercase} onCheckedChange={setIncludeUppercase} />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="lowercase">Lowercase (a-z)</Label>
                <Switch id="lowercase" checked={includeLowercase} onCheckedChange={setIncludeLowercase} />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="numbers">Numbers (0-9)</Label>
                <Switch id="numbers" checked={includeNumbers} onCheckedChange={setIncludeNumbers} />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="symbols">Symbols (!@#$%...)</Label>
                <Switch id="symbols" checked={includeSymbols} onCheckedChange={setIncludeSymbols} />
              </div>
            </div>
          </div>

          <Button className="w-full" size="lg" onClick={generatePassword}>
            <RefreshCw className="h-4 w-4 mr-2" /> Generate Password
          </Button>
        </div>
      </div>
    </UtilityToolLayout>
  );
};

export default PasswordGenerator;
