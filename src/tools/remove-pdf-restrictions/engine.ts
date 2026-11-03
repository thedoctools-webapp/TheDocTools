import type { EngineContext, EngineResult, FileInput } from "../types";
import { run as unlock } from "../unlock-pdf/engine";

export type RestrictionOptions = Record<string, never>;

/** Pure: removes print/copy/edit limits from a PDF that opens without a password. */
export async function run(input: FileInput[], _o: RestrictionOptions, ctx: EngineContext): Promise<EngineResult> {
  const res = await unlock(input, { password: "" }, ctx);
  if (!("error" in res)) {
    const note = res.stats.note === "Password removed" ? "Limits removed | print, copy and edit freely"
      : res.stats.note === "This PDF had no password | saved unchanged" ? "This PDF had no limits | saved unchanged" : res.stats.note;
    return { ...res, stats: { ...res.stats, note } };
  }
  if (/needs its password/.test(res.error.message)) {
    return {
      ok: false,
      error: { code: "invalid_input", message: `"${input[0]?.name}" needs a password to open. Use Unlock PDF and type the password there.` },
    };
  }
  return res;
}
