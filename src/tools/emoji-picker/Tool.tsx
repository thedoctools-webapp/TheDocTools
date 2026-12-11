import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ShieldCheck, Smile } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ToolPageShell from "@/components/ToolPageShell";
import { ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import { loadEmojiData, searchEmoji, SKIN_TONES, withSkinTone, type EmojiData, type SkinTone } from "./engine";

const PAGE = 240, RECENT = 16;
const CELL = "flex h-12 w-full items-center justify-center rounded-md border border-transparent text-2xl hover:border-border hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default function EmojiPickerTool() {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "", group = params.get("group") ?? "";
  const tone = (SKIN_TONES.some(([known]) => known === params.get("tone")) ? params.get("tone") : "none") as SkinTone;
  const [data, setData] = useState<EmojiData | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [recent, setRecent] = useState<{ emoji: string; name: string }[]>([]);
  const [status, setStatus] = useState("");

  const load = () => { setFailed(false); loadEmojiData().then(setData, () => setFailed(true)); };
  useEffect(load, []);
  useEffect(() => setShown(PAGE), [query, group]);

  const setParam = (key: string, value: string) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (value && value !== "none") next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });

  const matches = useMemo(() => (data ? searchEmoji(data, query, data.groups.includes(group) ? group : "") : []), [data, query, group]);
  const groups = useMemo(() => [["", "All"] as const, ...(data?.groups ?? []).map((name) => [name, name] as const)], [data]);

  const copy = async (emoji: string, name: string) => {
    try {
      await navigator.clipboard.writeText(emoji);
      toast.success(`Copied ${emoji}`);
      setStatus(`Copied ${name}`);
      setRecent((list) => [{ emoji, name }, ...list.filter((item) => item.emoji !== emoji)].slice(0, RECENT));
    } catch {
      toast.error("Copying is blocked in this browser. Select the emoji and copy it by hand.");
      setStatus("Copying failed");
    }
  };

  return (
    <ToolPageShell title={config.name} description={config.description} icon={Smile} colorClass="bg-role-productivity" specs={{ input: "Search words", output: "Copied emoji" }} nextTools={config.related}>
      <div className="space-y-5 py-4">
        <p className="inline-flex items-center gap-2 rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-foreground">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" /> Your searches stay on this device.
        </p>
        <div className="space-y-1">
          <Label htmlFor="emoji-search">Search emoji</Label>
          <Input id="emoji-search" type="search" className="h-11 max-w-md" autoComplete="off" placeholder="heart, rocket, thumbs up..." value={query} onChange={(event) => setParam("q", event.target.value)} />
        </div>
        <ChoiceRow label="Group" value={group} choices={groups} onChange={(value) => setParam("group", value)} />
        <ChoiceRow label="Skin tone (for hands and people)" value={tone} choices={SKIN_TONES} onChange={(value) => setParam("tone", value)} />
        <p className="sr-only" aria-live="polite">{status}</p>

        {recent.length > 0 && (
          <section aria-label="Recently copied" className="space-y-2">
            <h2 className="text-xs font-semibold uppercase text-muted-foreground">Recently copied</h2>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-1">
              {recent.map((item) => <li key={item.emoji}><button type="button" className={CELL} aria-label={`Copy ${item.name} again`} onClick={() => void copy(item.emoji, item.name)}>{item.emoji}</button></li>)}
            </ul>
          </section>
        )}

        {failed && <div role="alert" className="space-y-3 rounded-md border border-destructive p-3 text-sm text-destructive"><p>The emoji list could not be loaded.</p><Button variant="outline" onClick={load}>Try again</Button></div>}
        {!data && !failed && <p className="text-sm text-muted-foreground" role="status">Loading the emoji list...</p>}
        {data && (
          <section aria-label="Emoji" className="space-y-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">{matches.length === 0 ? "No emoji match. Try a simpler English word such as heart or car." : `${matches.length.toLocaleString("en-US")} emoji. Tap one to copy it.`}</p>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-1">
              {matches.slice(0, shown).map((entry) => {
                const emoji = withSkinTone(entry, tone);
                return <li key={entry.emoji}><button type="button" className={CELL} aria-label={`Copy ${entry.name}`} title={`${entry.name} | added in Emoji ${entry.since}`} onClick={() => void copy(emoji, entry.name)}>{emoji}</button></li>;
              })}
            </ul>
            {matches.length > shown && <Button variant="outline" onClick={() => setShown(shown + PAGE)}>Show more ({(matches.length - shown).toLocaleString("en-US")} left)</Button>}
          </section>
        )}
      </div>
    </ToolPageShell>
  );
}
