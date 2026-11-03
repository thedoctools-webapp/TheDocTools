import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { CleanOptions } from "./cleanPdf";

const ITEMS: { k: keyof CleanOptions; label: string; hint: string }[] = [
  { k: "details", label: "Document details", hint: "Title, author, dates and the program that made the file" },
  { k: "scripts", label: "Scripts and auto-actions", hint: "Code that runs by itself when the file opens, prints or closes" },
  { k: "attachments", label: "Attached files", hint: "Other files stored inside this PDF" },
  { k: "comments", label: "Comments and notes", hint: "Sticky notes, highlights and drawings. Links and form fields stay" },
];

/** Switches shared by the clean-up tools. Unused parts are always removed. */
export default function CleanOptionsPanel({ o, set, idPrefix }: { o: CleanOptions; set: (o: CleanOptions) => void; idPrefix: string }) {
  return (
    <div className="space-y-4">
      {ITEMS.map((it) => (
        <div key={it.k} className="flex min-h-11 items-start justify-between gap-3">
          <div className="space-y-0.5">
            <Label htmlFor={`${idPrefix}-${it.k}`}>{it.label}</Label>
            <p className="text-sm text-muted-foreground">{it.hint}</p>
          </div>
          <Switch id={`${idPrefix}-${it.k}`} checked={!!o[it.k]} onCheckedChange={(v) => set({ ...o, [it.k]: v })} />
        </div>
      ))}
      <p className="text-sm text-muted-foreground">Parts of the file that nothing uses any more are always removed. Pages, links, bookmarks and form fields are kept.</p>
    </div>
  );
}
