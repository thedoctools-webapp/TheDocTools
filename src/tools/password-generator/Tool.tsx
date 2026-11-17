import { useCallback, useMemo, useState } from "react";
import { Copy, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import PasswordStrengthMeter from "@/components/PasswordStrengthMeter";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { PasswordMode, PasswordOptions } from "./engine";

export default function PasswordGeneratorTool() {
  const [history, setHistory] = useState<string[]>([]);
  const update = useCallback((options: PasswordOptions, setOptions: (next: PasswordOptions) => void, patch: Partial<PasswordOptions>) => {
    setOptions({ ...options, ...patch });
  }, []);

  const input = useMemo(() => (options: PasswordOptions, setOptions: (next: PasswordOptions) => void) => {
    const set = (patch: Partial<PasswordOptions>) => update(options, setOptions, patch);
    const mode = options.mode as PasswordMode;

    return (
      <div className="space-y-5">
        <Tabs value={mode} onValueChange={(value) => set({ mode: value as PasswordMode })}>
          <TabsList aria-label="Password type" className="grid h-auto w-full grid-cols-3">
            <TabsTrigger className="min-h-11" value="random">Random</TabsTrigger>
            <TabsTrigger className="min-h-11" value="passphrase">Passphrase</TabsTrigger>
            <TabsTrigger className="min-h-11" value="bulk">Bulk</TabsTrigger>
          </TabsList>

          <TabsContent value="random" className="space-y-5 py-5">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="random-length">Length <span className="font-mono">{options.length}</span></Label>
              <span className="text-xs text-muted-foreground">4 to 128 characters</span>
            </div>
            <Slider id="random-length" aria-label="Password length" value={[options.length]} min={4} max={128} step={1} onValueChange={([length]) => set({ length })} />
            <CharacterOptions options={options} set={set} />
          </TabsContent>

          <TabsContent value="passphrase" className="space-y-5 py-5">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="word-count">Words <span className="font-mono">{options.wordCount}</span></Label>
              <span className="text-xs text-muted-foreground">3 to 8 Diceware words</span>
            </div>
            <Slider id="word-count" aria-label="Passphrase word count" value={[options.wordCount]} min={3} max={8} step={1} onValueChange={([wordCount]) => set({ wordCount })} />
            <div className="max-w-xs space-y-2">
              <Label htmlFor="word-separator">Word separator</Label>
              <Input id="word-separator" value={options.separator} maxLength={16} onChange={(event) => set({ separator: event.target.value })} />
            </div>
            <p className="text-xs text-muted-foreground">Words are selected locally from the EFF Diceware list with secure randomness.</p>
          </TabsContent>

          <TabsContent value="bulk" className="space-y-5 py-5">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="bulk-count">Passwords <span className="font-mono">{options.bulkCount}</span></Label>
              <span className="text-xs text-muted-foreground">5 to 50, in steps of 5</span>
            </div>
            <Slider id="bulk-count" aria-label="Bulk password count" value={[options.bulkCount]} min={5} max={50} step={5} onValueChange={([bulkCount]) => set({ bulkCount })} />
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="bulk-length">Length <span className="font-mono">{options.length}</span></Label>
              <span className="text-xs text-muted-foreground">8 to 64 characters</span>
            </div>
            <Slider id="bulk-length" aria-label="Bulk password length" value={[options.length]} min={8} max={64} step={1} onValueChange={([length]) => set({ length })} />
            <CharacterOptions options={options} set={set} />
          </TabsContent>
        </Tabs>
      </div>
    );
  }, [update]);

  const onResult = (result: string, options: PasswordOptions) => {
    if (options.mode !== "bulk") setHistory((previous) => [result, ...previous].slice(0, 10));
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Copied");
    } catch {
      toast.error("Clipboard access is unavailable");
    }
  };

  return (
    <TextToolShell<PasswordOptions>
      config={config}
      icon={KeyRound}
      colorClass="bg-role-security"
      specs={{ input: "None", output: "TXT" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ mode: "random", length: 16, uppercase: true, lowercase: true, numbers: true, symbols: true, wordCount: 4, separator: "-", bulkCount: 10 }}
      actionLabel={(options) => options.mode === "bulk" ? `Generate ${options.bulkCount} passwords` : options.mode === "passphrase" ? "Generate passphrase" : "Generate password"}
      renderCustomInput={input}
      onResult={onResult}
      history={history}
      showHistory={(options) => options.mode !== "bulk"}
      onCopy={(value) => { void copy(value); }}
      copyLabel={(options) => options.mode === "bulk" ? "Copy all" : options.mode === "passphrase" ? "Copy passphrase" : "Copy password"}
      renderResult={(result, options) => {
        if (options.mode === "bulk") {
          const rows = result.split("\n");
          return (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{rows.length} passwords generated</p>
              <ol aria-label="Generated passwords" className="max-h-72 divide-y divide-border overflow-auto rounded-md border border-border bg-muted/30">
                {rows.map((password, index) => (
                  <li key={`${index}-${password}`} className="flex min-h-11 items-center gap-3 px-3 py-1.5">
                    <span aria-hidden="true" className="w-6 shrink-0 text-right font-mono text-xs text-muted-foreground">{index + 1}</span>
                    <code className="min-w-0 flex-1 break-all font-mono text-sm text-foreground">{password}</code>
                    <Button variant="ghost" size="icon" className="min-h-11 min-w-11" aria-label={`Copy password ${index + 1}`} onClick={() => { void copy(password); }}><Copy className="h-4 w-4" /></Button>
                  </li>
                ))}
              </ol>
            </div>
          );
        }
        return (
          <div className="space-y-3">
            <output aria-label={options.mode === "passphrase" ? "Generated passphrase" : "Generated password"} className="block min-h-11 break-all rounded-md border border-input bg-background px-3 py-2 font-mono text-sm text-foreground">
              {result}
            </output>
            {options.mode === "random" && <PasswordStrengthMeter password={result} />}
            {options.mode === "passphrase" && <p className="text-xs text-muted-foreground">{options.wordCount} words from the local EFF Diceware list</p>}
          </div>
        );
      }}
    />
  );
}

function CharacterOptions({ options, set }: { options: PasswordOptions; set: (patch: Partial<PasswordOptions>) => void }) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-foreground">Include character types</legend>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {([
          ["uppercase", "Uppercase (A-Z)"],
          ["lowercase", "Lowercase (a-z)"],
          ["numbers", "Numbers (0-9)"],
          ["symbols", "Symbols (!@#$)"],
        ] as const).map(([key, label]) => (
          <div key={key} className="flex min-h-11 items-center gap-3">
            <Switch id={`password-${key}`} checked={options[key]} onCheckedChange={(checked) => set({ [key]: checked })} />
            <Label htmlFor={`password-${key}`}>{label}</Label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}