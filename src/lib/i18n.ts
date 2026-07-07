/**
 * Lightweight i18n scaffold (Phase 9).
 *
 * Intentionally dependency-free: swaps to `react-i18next` later without any
 * consumer refactor because the public API is the `t(key, vars?)` function.
 * Locale detection: URL `?lang=xx` -> localStorage `doctools.locale` ->
 * `navigator.language` -> "en".
 */

type Dict = Record<string, string>;

const en: Dict = {
  "common.download": "Download",
  "common.reset": "Process another",
  "common.cancel": "Cancel",
  "common.retry": "Retry",
  "common.processing": "Processing...",
  "error.generic": "This run failed",
  "error.file_too_large": "File is too large",
  "error.unsupported_type": "Unsupported file type",
  "tool.upload.drop": "Drop your file here",
  "tool.upload.or_click": "or click to browse",
};

const catalogs: Record<string, Dict> = { en };

const STORAGE_KEY = "doctools.locale";
const SUPPORTED = ["en"];

const detect = (): string => {
  if (typeof window === "undefined") return "en";
  const url = new URLSearchParams(window.location.search).get("lang");
  if (url && SUPPORTED.includes(url)) return url;
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored && SUPPORTED.includes(stored)) return stored;
  const nav = window.navigator.language?.slice(0, 2);
  return nav && SUPPORTED.includes(nav) ? nav : "en";
};

let currentLocale = detect();

export const getLocale = () => currentLocale;

export const setLocale = (locale: string) => {
  if (!SUPPORTED.includes(locale)) return;
  currentLocale = locale;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, locale);
    document.documentElement.setAttribute("lang", locale);
  }
};

export const t = (key: string, vars?: Record<string, string | number>): string => {
  const dict = catalogs[currentLocale] ?? en;
  let raw = dict[key] ?? en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      raw = raw.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
    }
  }
  return raw;
};

export const registerCatalog = (locale: string, dict: Dict) => {
  catalogs[locale] = { ...(catalogs[locale] ?? {}), ...dict };
  if (!SUPPORTED.includes(locale)) SUPPORTED.push(locale);
};
