// Emoji list and search. The data (Unicode's own names and groups plus search words)
// is loaded on first use so it is not part of the page's first download.

export interface EmojiEntry { emoji: string; name: string; group: string; words: string[]; skinTones: boolean; since: string }
export interface EmojiData { groups: string[]; list: EmojiEntry[] }
export type SkinTone = "none" | "light" | "medium-light" | "medium" | "medium-dark" | "dark";
export const SKIN_TONES: ReadonlyArray<readonly [SkinTone, string]> = [["none", "Default"], ["light", "Light"], ["medium-light", "Medium light"], ["medium", "Medium"], ["medium-dark", "Medium dark"], ["dark", "Dark"]];
const TONE_MARK: Record<Exclude<SkinTone, "none">, string> = { light: "\u{1F3FB}", "medium-light": "\u{1F3FC}", medium: "\u{1F3FD}", "medium-dark": "\u{1F3FE}", dark: "\u{1F3FF}" };

interface RawGroup { name: string; emojis: { emoji: string; name: string; skin_tone_support: boolean; emoji_version: string }[] }

export function buildEmojiData(groups: RawGroup[], words: Record<string, string[] | undefined>): EmojiData {
  const list: EmojiEntry[] = [];
  for (const group of groups) {
    for (const item of group.emojis) {
      const extra = (words[item.emoji] ?? []).map((word) => word.replace(/_/g, " ").toLowerCase());
      list.push({ emoji: item.emoji, name: item.name, group: group.name, words: [...new Set(extra)].filter((word) => word !== item.name), skinTones: item.skin_tone_support, since: item.emoji_version });
    }
  }
  return { groups: groups.map((group) => group.name), list };
}

let loaded: Promise<EmojiData> | undefined;
export function loadEmojiData(): Promise<EmojiData> {
  loaded ??= Promise.all([import("unicode-emoji-json/data-by-group.json"), import("emojilib/dist/emoji-en-US.json")])
    .then(([groups, words]) => buildEmojiData((groups.default ?? groups) as unknown as RawGroup[], (words.default ?? words) as unknown as Record<string, string[]>))
    .catch((error) => { loaded = undefined; throw error; });
  return loaded;
}

/**
 * Every typed word must be found in the emoji's name or search words. Emoji whose name starts with
 * the search come first, then names holding it, then matches on search words; order inside each is Unicode's.
 */
export function searchEmoji(data: EmojiData, query: string, group = ""): EmojiEntry[] {
  const pool = group ? data.list.filter((entry) => entry.group === group) : data.list;
  const typed = query.trim().toLowerCase();
  if (!typed) return pool;
  const exact = pool.filter((entry) => entry.emoji === query.trim());
  if (exact.length) return exact;
  const terms = typed.split(/\s+/);
  const ranked: EmojiEntry[][] = [[], [], []];
  for (const entry of pool) {
    const name = entry.name.toLowerCase();
    if (!terms.every((term) => name.includes(term) || entry.words.some((word) => word.includes(term)))) continue;
    ranked[name.startsWith(typed) ? 0 : terms.every((term) => name.includes(term)) ? 1 : 2].push(entry);
  }
  return ranked.flat();
}

const PEOPLE = new Set(["\u{1F9D1}", "\u{1F468}", "\u{1F469}"]);

/**
 * The emoji in a skin tone, following Unicode's rule: the tone mark goes straight after the person or
 * hand (replacing the "show as picture" mark), and joined emoji with several people get it on each person.
 */
export function withSkinTone(entry: Pick<EmojiEntry, "emoji" | "skinTones">, tone: SkinTone): string {
  if (tone === "none" || !entry.skinTones) return entry.emoji;
  const mark = TONE_MARK[tone];
  const parts = entry.emoji.split("\u200D").map((part) => Array.from(part));
  const people = parts.filter((part) => PEOPLE.has(part[0]));
  for (const part of people.length ? people : [parts[0]]) {
    if (part[1] === "\uFE0F") part.splice(1, 1, mark); else part.splice(1, 0, mark);
  }
  return parts.map((part) => part.join("")).join("\u200D");
}
