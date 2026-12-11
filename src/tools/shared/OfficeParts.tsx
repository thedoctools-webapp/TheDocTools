// On-screen lists for the Word and PowerPoint splitters: the parts or slides of the chosen file, read on the device.
import { useEffect, useState } from "react";
import { CheckOption } from "./TextOptionControls";
import type { SplitAt } from "./wordDocument";

type Listing = { state: "reading" } | { state: "ready"; titles: string[] } | { state: "failed"; message: string };

/** Runs a reader over the file whenever the file or the setting changes; a stale answer is dropped. */
function useListing(file: File | undefined, key: string, read: (input: { name: string; bytes: Uint8Array }) => Promise<string[]>): Listing {
  const [listing, setListing] = useState<Listing>({ state: "reading" });
  useEffect(() => {
    if (!file) return;
    let alive = true;
    setListing({ state: "reading" });
    (async () => {
      try {
        const titles = await read({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
        if (alive) setListing({ state: "ready", titles });
      } catch (e) {
        if (alive) setListing({ state: "failed", message: e instanceof Error && (e.name === "InvalidOfficeInput" || e.name === "DamagedOfficeFile") ? e.message : "The file could not be read." });
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, key]);
  return listing;
}

export const useWordParts = (file: File | undefined, at: SplitAt) => useListing(file, at, async (input) => (await import("./wordSections")).partTitles(input, at));
export const useSlideTitles = (file: File | undefined) => useListing(file, "slides", async (input) => (await import("../ppt-splitter/engine")).slideTitles(input));

const Waiting = ({ listing, what }: { listing: Listing; what: string }) =>
  listing.state === "reading" ? <p className="text-sm text-muted-foreground" role="status">Reading the {what}...</p>
    : listing.state === "failed" ? <p className="text-sm text-destructive" role="status">{listing.message}</p> : null;

/** A numbered list of titles; long lists scroll inside their own box. */
export function TitleList({ listing, what, label, empty, untitled }: { listing: Listing; what: string; label: (count: number) => string; empty?: string; untitled: string }) {
  if (listing.state !== "ready") return <Waiting listing={listing} what={what} />;
  if (empty && listing.titles.length < 2) return <p className="text-sm text-foreground" role="status">{empty}</p>;
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground" role="status">{label(listing.titles.length)}</p>
      <ol className="max-h-64 list-decimal space-y-1 overflow-auto rounded-xl border border-border bg-muted py-3 pl-10 pr-3 text-sm text-foreground" tabIndex={0} aria-label={label(listing.titles.length)}>
        {listing.titles.map((title, i) => <li key={i} className="[overflow-wrap:anywhere]">{title || <span className="text-muted-foreground">{untitled}</span>}</li>)}
      </ol>
    </div>
  );
}

/** The parts of a Word file as tick boxes; keep holds the positions (from 1) of the ticked parts. */
export function PartPicker({ listing, keep, onChange, empty }: { listing: Listing; keep: number[]; onChange: (keep: number[]) => void; empty: string }) {
  if (listing.state !== "ready") return <Waiting listing={listing} what="parts" />;
  if (listing.titles.length < 2) return <p className="text-sm text-foreground" role="status">{empty}</p>;
  const ticked = new Set(keep.filter((n) => n <= listing.titles.length));
  const toggle = (n: number, on: boolean) => { const next = new Set(ticked); if (on) next.add(n); else next.delete(n); onChange([...next].sort((a, b) => a - b)); };
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-foreground" aria-live="polite">Parts to keep: {ticked.size} of {listing.titles.length} ticked</legend>
      <div className="max-h-80 overflow-auto rounded-xl border border-border bg-muted px-3 py-1">
        {listing.titles.map((title, i) => <CheckOption key={i} label={`${i + 1}. ${title}`} checked={ticked.has(i + 1)} onChange={(on) => toggle(i + 1, on)} />)}
      </div>
    </fieldset>
  );
}
