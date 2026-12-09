/** A cautious, local estimate of how hard a password is to guess. It never returns or logs the password. */

export type StrengthLevel = "Very weak" | "Weak" | "Fair" | "Strong" | "Very strong";
export interface PasswordStrength {
  level: StrengthLevel;
  /** 1 to 4, for a four-step meter. */
  score: 1 | 2 | 3 | 4;
  bits: number;
  length: number;
  characterTypes: string[];
  findings: string[];
  suggestions: string[];
}

const COMMON_NUMERIC = new Set(["123456", "1234567", "12345678", "123456789", "1234567890", "111111", "000000", "123123", "654321", "112233", "121212", "696969", "7777777", "666666", "1q2w3e4r", "1q2w3e", "1qaz2wsx", "qwerty123", "abc123", "a1b2c3", "pass123"]);
const COMMON_WORDS = new Set(["password", "passwort", "passw", "pass", "qwerty", "qwertyuiop", "asdfgh", "asdfghjkl", "zxcvbn", "zxcvbnm", "letmein", "welcome", "admin", "administrator", "iloveyou", "dragon", "monkey", "football", "baseball", "master", "sunshine", "princess", "login", "abc", "starwars", "shadow", "superman", "batman", "michael", "trustno", "hello", "freedom", "whatever", "secret", "changeme", "default", "test", "guest", "root", "user", "ninja", "mustang", "access", "flower", "hottie", "loveme", "donald", "charlie", "jesus", "lovely", "ashley", "bailey", "passion", "killer", "soccer", "hockey", "computer", "internet", "google"]);
const LEET: Record<string, string> = { "@": "a", "4": "a", "0": "o", "1": "i", "!": "i", "3": "e", "$": "s", "5": "s", "7": "t" };
const KEY_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "poiuytrewq", "lkjhgfdsa", "mnbvcxz"];
const WORD_BITS = Math.log2(7776);

function isCommon(password: string): boolean {
  const lower = password.toLowerCase();
  if (COMMON_NUMERIC.has(lower) || COMMON_WORDS.has(lower)) return true;
  // "P@ssw0rd!" and "Welcome2024" are the same guess as the plain word.
  const word = Array.from(lower.replace(/[\d\W_]+$/, ""), (c) => LEET[c] ?? c).join("").replace(/[^a-z]/g, "");
  return COMMON_WORDS.has(word) || COMMON_WORDS.has(lower.replace(/[^a-z]/g, ""));
}

/** Characters that add nothing because they continue a repeat, an alphabet or number run, or a keyboard row. */
function predictableCharacters(chars: string[]): { repeats: number; sequences: number } {
  let repeats = 0;
  let sequences = 0;
  const codes = chars.map((c) => c.toLowerCase().codePointAt(0) ?? 0);
  for (let start = 0; start < codes.length;) {
    let end = start + 1;
    while (end < codes.length && codes[end] === codes[start]) end++;
    if (end - start >= 3) repeats += end - start - 1;
    start = end;
  }
  for (let start = 0; start < codes.length - 1;) {
    const step = codes[start + 1] - codes[start];
    let end = start + 1;
    if (step === 1 || step === -1) while (end < codes.length && codes[end] - codes[end - 1] === step) end++;
    if (end - start >= 3) { sequences += end - start - 1; start = end; } else start += 1;
  }
  const lower = chars.join("").toLowerCase();
  for (const row of KEY_ROWS) {
    for (let size = row.length; size >= 4; size--) {
      let found = false;
      for (let at = 0; at + size <= row.length && !found; at++) if (lower.includes(row.slice(at, at + size))) { sequences += size - 1; found = true; }
      if (found) break;
    }
  }
  return { repeats, sequences };
}

function repeatedBlock(password: string): number {
  for (let size = 1; size <= password.length / 2; size++) {
    if (password.length % size === 0 && password.slice(0, size).repeat(password.length / size) === password) return size;
  }
  return 0;
}

export function estimatePasswordStrength(password: string): PasswordStrength {
  const chars = Array.from(password);
  const length = chars.length;
  const types: string[] = [];
  let pool = 0;
  if (/[a-z]/.test(password)) { pool += 26; types.push("lowercase letters"); }
  if (/[A-Z]/.test(password)) { pool += 26; types.push("uppercase letters"); }
  if (/[0-9]/.test(password)) { pool += 10; types.push("digits"); }
  if (/[\x20-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/.test(password)) { pool += 33; types.push("symbols"); }
  if (/[^\x20-\x7e]/.test(password)) { pool += 100; types.push("other characters"); }
  const perChar = Math.log2(Math.max(pool, 2));

  const findings: string[] = [];
  const suggestions: string[] = [];
  let effective = length;
  const { repeats, sequences } = predictableCharacters(chars);
  if (repeats > 0) { findings.push("Repeats the same character several times in a row."); effective -= repeats; }
  if (sequences > 0) { findings.push("Contains an alphabet, number or keyboard run such as abc, 123 or qwerty."); effective -= sequences; }
  const block = repeatedBlock(password);
  if (block > 0 && block < length) { findings.push("Is one short piece repeated."); effective = Math.min(effective, block + 1); }
  let bits = Math.max(1, effective) * perChar;

  const years = password.match(/(?:19|20)\d{2}/g);
  if (years) { findings.push("Contains a year, which is one of the first things guessed."); bits -= years.length * 6; }

  const words = password.trim().split(/[\s\-_.]+/).filter(Boolean);
  if (words.length >= 3 && words.every((word) => /^[A-Za-z]+$/.test(word))) {
    const asWords = words.length * WORD_BITS;
    if (asWords < bits) { bits = asWords; findings.push(`Looks like ${words.length} words, so it is counted per word, not per letter.`); }
  }

  const common = isCommon(password);
  if (common) { findings.push("Is, or is built on, one of the most common passwords."); bits = Math.min(bits, 10); }
  bits = Math.max(0, Math.round(bits));

  if (length < 12) suggestions.push("Make it at least 12 characters long; length helps more than anything else.");
  if (types.length < 3 && !(words.length >= 4)) suggestions.push("Mix letter case, digits and symbols, or use four or more unrelated words.");
  if (repeats > 0 || sequences > 0 || years || (block > 0 && block < length)) suggestions.push("Avoid repeats, runs, years and dates.");
  if (common) suggestions.push("Do not use a common password, even with digits or symbols added.");

  const level: StrengthLevel = bits < 28 ? "Very weak" : bits < 40 ? "Weak" : bits < 60 ? "Fair" : bits < 80 ? "Strong" : "Very strong";
  const score = (level === "Very weak" || level === "Weak" ? 1 : level === "Fair" ? 2 : level === "Strong" ? 3 : 4) as 1 | 2 | 3 | 4;
  return { level, score, bits, length, characterTypes: types, findings, suggestions };
}
