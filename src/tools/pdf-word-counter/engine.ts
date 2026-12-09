import type { EngineContext, EngineResult, FileInput } from "../types";
import { throwIfAborted } from "../types";
import { toCsv } from "../shared/csv";
import { plural } from "../shared/pdfRead";
import { READING_WPM, formatMinutes } from "../shared/textStats";
import { countWords, readPageTexts } from "../shared/pdfText";

export type WordCountOptions = Record<string, never>;

/** Pure: "about 3 min" reading time at the shared reading speed and in the shared wording. */
export function readingTime(words: number): string {
  if (words === 0) return "0 min";
  const minutes = words / READING_WPM;
  // Under an hour, the same wording as the other counters ("27 sec", "3 min 20 sec").
  if (minutes < 60) return `about ${formatMinutes(minutes)}`;
  const min = Math.round(minutes);
  return `about ${Math.floor(min / 60)} h ${min % 60} min`;
}

/** Pure: page ranges like "1-3, 7". */
export function pageRanges(pages: number[]): string {
  const out: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    let j = i; while (j + 1 < pages.length && pages[j + 1] === pages[j] + 1) j++;
    out.push(i === j ? `${pages[i]}` : `${pages[i]}-${pages[j]}`); i = j;
  }
  return out.join(", ");
}

/** Counts words and characters on every page, plus the totals. Pages without text are flagged as possible scans. */
export async function run(input: FileInput[], _o: WordCountOptions, ctx: EngineContext): Promise<EngineResult> {
  if (input.length !== 1) return { ok: false, error: { code: "invalid_input", message: "Add one PDF file." } };
  const [file] = input;
  try {
    ctx.onProgress(5, `Reading ${file.name}`);
    let texts: string[];
    try {
      texts = await readPageTexts(file.bytes, {
        signal: ctx.signal,
        onPage: (d, t) => ctx.onProgress(5 + Math.round((d / t) * 85), `Reading page ${d} of ${t}`),
      });
    } catch (e) {
      const name = (e as Error)?.name;
      if (name === "AbortError") throw e;
      ctx.logger.warn("pdf-word-counter could not open file", e);
      if (name === "PasswordException") return { ok: false, error: { code: "invalid_input", message: `"${file.name}" needs a password to open. Remove it with Unlock PDF first, then try again.` } };
      return { ok: false, error: { code: "invalid_input", message: `"${file.name}" could not be read. It may be damaged.` } };
    }
    throwIfAborted(ctx.signal);

    let words = 0, chars = 0, noSpace = 0;
    const blank: number[] = [];
    const rows = texts.map((t, i) => {
      const w = countWords(t);
      const c = [...t.replace(/\n/g, " ").trim()].length;
      const ns = [...t.replace(/\s/g, "")].length;
      words += w; chars += c; noSpace += ns;
      if (ns === 0) blank.push(i + 1);
      return [String(i + 1), String(w), String(c), ns === 0 ? "No text found" : ""];
    });
    rows.push(["Total", String(words), String(chars), ""]);

    const parts = [
      plural(words, "word"),
      `${plural(chars, "character")} (${noSpace.toLocaleString("en-US")} without spaces)`,
      plural(texts.length, "page"),
      `reading time ${readingTime(words)}`,
    ];
    if (blank.length === texts.length) parts.push("no text found, the pages may be scans: run OCR PDF first to count them");
    else if (blank.length) parts.push(`no text on ${blank.length === 1 ? "page" : "pages"} ${pageRanges(blank)}, they may be scans`);

    const headers = ["Page", "Words", "Characters", "Note"];
    const data = toCsv(headers, rows);
    ctx.onProgress(100, "Done");
    return {
      ok: true,
      data,
      report: { title: `${words.toLocaleString("en-US")} ${words === 1 ? "word" : "words"}`, headers, rows },
      stats: { bytesIn: file.bytes.byteLength, bytesOut: data.byteLength, itemsIn: 1, itemsOut: words, note: parts.join(" | ") },
    };
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return { ok: false, error: { code: "cancelled", message: "Cancelled. Nothing was saved." } };
    ctx.logger.error("pdf-word-counter failed", e);
    return { ok: false, error: { code: "processing_failed", message: "The words could not be counted. Please try again." } };
  }
}
