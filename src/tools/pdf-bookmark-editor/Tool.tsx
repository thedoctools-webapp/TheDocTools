import { useEffect, useId, useState } from "react";
import { ArrowDown, ArrowUp, Bookmark as BookmarkIcon, IndentDecrease, IndentIncrease, Plus, Trash2 } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import config from "./tool.config";
import { checkBookmarks, MAX_LEVEL, type Bookmark, type BookmarkOptions } from "./engine";

const keyOf = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;

function Options({ o, set, file }: { o: BookmarkOptions; set: (o: BookmarkOptions) => void; file?: File }) {
  const [pageCount, setPageCount] = useState(0);
  const [status, setStatus] = useState("");
  const panelId = useId();
  const list = o.bookmarks;

  useEffect(() => {
    if (!file) return;
    let live = true;
    (async () => {
      setStatus("Reading current bookmarks...");
      try {
        const { readOutline } = await import("./engine");
        const r = await readOutline(new Uint8Array(await file.arrayBuffer()));
        if (!live) return;
        setPageCount(r.pageCount);
        const notes = [`${r.bookmarks.length ? `${r.bookmarks.length} existing bookmark${r.bookmarks.length === 1 ? "" : "s"} loaded` : "No bookmarks yet"} | ${r.pageCount} page${r.pageCount === 1 ? "" : "s"}`];
        if (r.skipped) notes.push(`${r.skipped} could not be read and will be dropped`);
        if (r.flattened) notes.push(`${r.flattened} deeply nested moved up a level`);
        setStatus(notes.join(" | "));
        if (o.sourceKey !== keyOf(file)) {
          set({ ...o, sourceKey: keyOf(file), bookmarks: r.bookmarks.length ? r.bookmarks : [{ title: "Chapter 1", page: 1, level: 0 }] });
        }
      } catch {
        if (live) setStatus("This PDF could not be read. It may be damaged or password protected.");
      }
    })();
    return () => { live = false; };
    // Re-read only when a different file is chosen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file && keyOf(file)]);

  const update = (i: number, patch: Partial<Bookmark>) => set({ ...o, bookmarks: list.map((b, k) => (k === i ? { ...b, ...patch } : b)) });
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    // Keep indents valid after the swap.
    for (let k = 0; k < next.length; k++) next[k] = { ...next[k], level: Math.min(next[k].level, k === 0 ? 0 : next[k - 1].level + 1) };
    set({ ...o, bookmarks: next });
  };
  const remove = (i: number) => {
    const next = list.filter((_, k) => k !== i);
    for (let k = 0; k < next.length; k++) next[k] = { ...next[k], level: Math.min(next[k].level, k === 0 ? 0 : next[k - 1].level + 1) };
    set({ ...o, bookmarks: next });
  };
  const add = () => {
    const last = list[list.length - 1];
    const page = Math.min(pageCount || 1, (last?.page ?? 0) + 1);
    set({ ...o, bookmarks: [...list, { title: `Bookmark ${list.length + 1}`, page, level: last?.level ?? 0 }] });
  };
  const problem = pageCount ? checkBookmarks(list, pageCount) : null;

  return (
    <div className="space-y-4">
      {status && <p className="text-sm text-muted-foreground" aria-live="polite">{status}</p>}
      <ol className="space-y-2" aria-label="Bookmarks">
        {list.map((b, i) => (
          <li key={i} className="rounded-xl border bg-card p-3" style={{ marginInlineStart: `${b.level * 0.75}rem` }}>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-0 flex-1 basis-40 space-y-1">
                <Label htmlFor={`bm-title-${i}`} className="text-xs">Name</Label>
                <Input id={`bm-title-${i}`} className="min-h-11" value={b.title} maxLength={200} onChange={(e) => update(i, { title: e.target.value })} />
              </div>
              <div className="w-20 space-y-1">
                <Label htmlFor={`bm-page-${i}`} className="text-xs">Page</Label>
                <Input id={`bm-page-${i}`} className="min-h-11" type="number" inputMode="numeric" min={1} max={pageCount || undefined}
                  value={Number.isFinite(b.page) ? b.page : ""} onChange={(e) => update(i, { page: Math.trunc(Number(e.target.value)) })} />
              </div>
              <div className="flex flex-wrap gap-1">
                <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Move "${b.title}" left`}
                  disabled={b.level === 0} onClick={() => {
                    const next = list.map((x, k) => (k === i ? { ...x, level: x.level - 1 } : x));
                    // Children that were two steps deeper must come up too.
                    for (let k = i + 1; k < next.length && next[k].level > next[k - 1].level + 1; k++) next[k] = { ...next[k], level: next[k].level - 1 };
                    set({ ...o, bookmarks: next });
                  }}>
                  <IndentDecrease className="h-4 w-4" />
                </Button>
                <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Move "${b.title}" inside the one above`}
                  disabled={i === 0 || b.level >= MAX_LEVEL || b.level > list[i - 1].level} onClick={() => update(i, { level: b.level + 1 })}>
                  <IndentIncrease className="h-4 w-4" />
                </Button>
                <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Move "${b.title}" up`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Move "${b.title}" down`} disabled={i === list.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Remove "${b.title}"`} onClick={() => remove(i)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      {list.length === 0 && <p className="text-sm text-muted-foreground">No bookmarks. Saving now removes every bookmark from the PDF.</p>}
      <Button type="button" variant="outline" className="min-h-11" onClick={add}><Plus className="mr-2 h-4 w-4" />Add bookmark</Button>
      <div className="flex items-center gap-3">
        <Checkbox id={panelId} checked={o.openPanel ?? true} onCheckedChange={(v) => set({ ...o, openPanel: v === true })} />
        <Label htmlFor={panelId}>Show the bookmarks panel when the PDF opens</Label>
      </div>
      {problem && <p className="text-sm text-destructive" role="alert">{problem}</p>}
    </div>
  );
}

const PdfBookmarkEditorTool = () => (
  <ToolShell<BookmarkOptions>
    config={config}
    icon={BookmarkIcon}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ bookmarks: [], openPanel: true }}
    reorderable={false}
    actionLabel={() => "Save bookmarks"}
    renderOptions={(o, set, files) => <Options o={o} set={set} file={files[0]} />}
  />
);

export default PdfBookmarkEditorTool;
