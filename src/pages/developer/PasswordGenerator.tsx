import { useState, useCallback, useMemo } from "react";
import { Lock, Copy, RefreshCw } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import PasswordStrengthMeter from "@/components/PasswordStrengthMeter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

const WORDS = ["correct","horse","battery","staple","thunder","magic","crystal","phantom","silver","golden","ocean","forest","mountain","river","dragon","falcon","shadow","ember","frost","dawn","pixel","cipher","quantum","nebula","cosmic","atlas","zenith","orbit","prism","lunar","solar","arctic","blazing","swift","iron","copper","jade","onyx","ruby","sage"];

const PasswordGenerator = () => {
  const [length, setLength] = useState(16);
  const [uppercase, setUppercase] = useState(true);
  const [lowercase, setLowercase] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"random" | "passphrase" | "bulk">("random");
  const [wordCount, setWordCount] = useState(4);
  const [separator, setSeparator] = useState("-");
  const [bulkCount, setBulkCount] = useState(10);
  const [bulkPasswords, setBulkPasswords] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);

  const generateOne = useCallback((len?: number) => {
    let chars = "";
    if (uppercase) chars += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (lowercase) chars += "abcdefghijklmnopqrstuvwxyz";
    if (numbers) chars += "0123456789";
    if (symbols) chars += "!@#$%^&*()_+-=[]{}|;:,.<>?";
    if (!chars) { toast.error("Select at least one character type."); return ""; }
    const l = len || length;
    const arr = new Uint32Array(l);
    crypto.getRandomValues(arr);
    return Array.from(arr, v => chars[v % chars.length]).join("");
  }, [length, uppercase, lowercase, numbers, symbols]);

  const generatePassphrase = useCallback(() => {
    const arr = new Uint32Array(wordCount);
    crypto.getRandomValues(arr);
    return Array.from(arr, v => WORDS[v % WORDS.length]).join(separator);
  }, [wordCount, separator]);

  const generate = useCallback(() => {
    if (mode === "random") {
      const pw = generateOne();
      if (pw) {
        setPassword(pw);
        setHistory(prev => [pw, ...prev.slice(0, 19)]);
        toast.success("Password generated!");
      }
    } else if (mode === "passphrase") {
      const pp = generatePassphrase();
      setPassword(pp);
      setHistory(prev => [pp, ...prev.slice(0, 19)]);
      toast.success("Passphrase generated!");
    } else {
      const pws = Array.from({ length: bulkCount }, () => generateOne());
      setBulkPasswords(pws.filter(Boolean));
      toast.success(`${bulkCount} passwords generated!`);
    }
  }, [mode, generateOne, generatePassphrase, bulkCount]);

  const copyPw = (pw: string) => {
    navigator.clipboard.writeText(pw);
    toast.success("Copied!");
  };

  return (
    <ToolPageLayout title="Password Generator" description="Generate secure passwords, passphrases, and bulk password lists" icon={Lock} colorClass="bg-role-dev">
      <div className="space-y-6 py-6">
        <Tabs value={mode} onValueChange={(v) => setMode(v as any)}>
          <TabsList>
            <TabsTrigger value="random">Random</TabsTrigger>
            <TabsTrigger value="passphrase">Passphrase</TabsTrigger>
            <TabsTrigger value="bulk">Bulk Generate</TabsTrigger>
          </TabsList>

          <TabsContent value="random" className="space-y-5 mt-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Length: {length}</Label>
              </div>
              <Slider value={[length]} onValueChange={([v]) => setLength(v)} min={4} max={128} step={1} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2"><Switch checked={uppercase} onCheckedChange={setUppercase} /><Label>Uppercase (A-Z)</Label></div>
              <div className="flex items-center gap-2"><Switch checked={lowercase} onCheckedChange={setLowercase} /><Label>Lowercase (a-z)</Label></div>
              <div className="flex items-center gap-2"><Switch checked={numbers} onCheckedChange={setNumbers} /><Label>Numbers (0-9)</Label></div>
              <div className="flex items-center gap-2"><Switch checked={symbols} onCheckedChange={setSymbols} /><Label>Symbols (!@#$)</Label></div>
            </div>
          </TabsContent>

          <TabsContent value="passphrase" className="space-y-5 mt-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Words: {wordCount}</Label>
              </div>
              <Slider value={[wordCount]} onValueChange={([v]) => setWordCount(v)} min={3} max={8} step={1} />
            </div>
            <div className="flex items-center gap-2">
              <Label>Separator:</Label>
              <Input value={separator} onChange={(e) => setSeparator(e.target.value)} className="w-20 font-mono" />
            </div>
          </TabsContent>

          <TabsContent value="bulk" className="space-y-5 mt-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Count: {bulkCount}</Label>
              </div>
              <Slider value={[bulkCount]} onValueChange={([v]) => setBulkCount(v)} min={5} max={50} step={5} />
            </div>
            <div className="space-y-3">
              <Label>Length: {length}</Label>
              <Slider value={[length]} onValueChange={([v]) => setLength(v)} min={8} max={64} step={1} />
            </div>
          </TabsContent>
        </Tabs>

        <Button onClick={generate} className="w-full">
          <RefreshCw className="mr-2 h-4 w-4" />
          {mode === "bulk" ? `Generate ${bulkCount} Passwords` : "Generate"}
        </Button>

        {password && mode !== "bulk" && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input value={password} readOnly className="font-mono text-sm bg-muted/30 flex-1" />
              <Button variant="secondary" size="icon" aria-label="Copy password" onClick={() => copyPw(password)}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <PasswordStrengthMeter password={password} />
          </div>
        )}

        {mode === "bulk" && bulkPasswords.length > 0 && (
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="px-4 py-2 border-b border-border bg-muted/30 flex items-center justify-between">
              <span className="text-sm font-medium">{bulkPasswords.length} passwords</span>
              <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => { navigator.clipboard.writeText(bulkPasswords.join("\n")); toast.success("All copied!"); }}>
                Copy All
              </Button>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-border">
              {bulkPasswords.map((pw, i) => (
                <div key={i} className="flex items-center gap-2 px-4 py-1.5 hover:bg-muted/20 group">
                  <span className="text-[10px] text-muted-foreground font-mono w-6">{i + 1}</span>
                  <span className="font-mono text-xs text-foreground flex-1 truncate">{pw}</span>
                  <button onClick={() => copyPw(pw)} className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <Copy className="h-3 w-3 text-muted-foreground" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {history.length > 0 && mode !== "bulk" && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">History</p>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {history.slice(0, 10).map((pw, i) => (
                <div key={i} className="flex items-center gap-2 group">
                  <span className="font-mono text-xs text-muted-foreground truncate flex-1">{pw}</span>
                  <button onClick={() => copyPw(pw)} className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <Copy className="h-3 w-3 text-muted-foreground" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Choose mode: Random, Passphrase, or Bulk", "Configure length and character options", "Click Generate", "View strength meter and copy result"]} />
      <FAQSection toolName="Password Generator" />
      <RelatedToolsGrid currentToolHref="/password-generator" />
    </ToolPageLayout>
  );
};

export default PasswordGenerator;
