// Phase 14 | i18n SDK — loads translations from Supabase, caches per-locale
// bundles in localStorage, and exposes a synchronous t() helper.
//
// Boot resilience: this runs on every page load, so it must never block or
// retry when the backend is unreachable. It now issues at most two queries on
// a cold cache (locale list + bundle), reuses a stale cache indefinitely as a
// fallback, derives text direction from the already-fetched locale list
// instead of a third round-trip, and degrades silently to source strings.
import { supabase } from "@/integrations/supabase/client";

export type LocaleCode = string;
export interface Locale {
  code: LocaleCode;
  name: string;
  native_name: string;
  direction: "ltr" | "rtl";
  is_default: boolean;
}

const STORAGE_KEY = (code: string) => `dt_i18n_${code}`;
const LOCALE_KEY = "dt_i18n_locale";
const LOCALES_KEY = "dt_i18n_locales";
const CACHE_TTL_MS = 30 * 60 * 1000;
const QUERY_TIMEOUT_MS = 6000;

const DEFAULT_LOCALES: Locale[] = [
  { code: "en", name: "English", native_name: "English", direction: "ltr", is_default: true },
];

let currentLocale: LocaleCode = "en";
let localeList: Locale[] = DEFAULT_LOCALES;
let bundle: Record<string, string> = {};
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

/** Resolves to null instead of hanging or throwing when the backend is down. */
async function safe<T>(p: PromiseLike<T>): Promise<T | null> {
  try {
    return await Promise.race([
      Promise.resolve(p),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), QUERY_TIMEOUT_MS)),
    ]);
  } catch {
    return null;
  }
}

function readCache<T>(key: string): { at: number; data: T } | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as { at: number; data: T }) : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, data: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), data }));
  } catch {
    // ignore
  }
}

export function subscribeI18n(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getLocale(): LocaleCode {
  return currentLocale;
}

function detectLocale(available: LocaleCode[], fallback: LocaleCode): LocaleCode {
  try {
    const saved = localStorage.getItem(LOCALE_KEY);
    if (saved && available.includes(saved)) return saved;
  } catch {
    // ignore
  }
  const nav = typeof navigator !== "undefined" ? navigator.language.split("-")[0] : fallback;
  return available.includes(nav) ? nav : fallback;
}

export async function listLocales(): Promise<Locale[]> {
  const cached = readCache<Locale[]>(LOCALES_KEY);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS && cached.data?.length) {
    return cached.data;
  }
  const res = await safe(
    supabase
      .from("i18n_locales")
      .select("code,name,native_name,direction,is_default,is_enabled")
      .eq("is_enabled", true)
      .order("is_default", { ascending: false })
  );
  const rows = (res?.data ?? []) as Locale[];
  if (rows.length) {
    writeCache(LOCALES_KEY, rows);
    return rows;
  }
  // Stale cache beats an empty result when the backend is unreachable.
  return cached?.data?.length ? cached.data : DEFAULT_LOCALES;
}

async function fetchBundle(code: LocaleCode): Promise<Record<string, string>> {
  const cached = readCache<Record<string, string>>(STORAGE_KEY(code));
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.data;

  const [stringsRes, translationsRes] = await Promise.all([
    safe(
      supabase
        .from("i18n_strings")
        .select("id,key,source_value,namespace_id,i18n_namespaces(slug)")
    ),
    safe(
      supabase
        .from("i18n_translations")
        .select("string_id,value,status")
        .eq("locale_code", code)
        .in("status", ["translated", "reviewed"])
    ),
  ]);

  const strings = stringsRes?.data as any[] | null | undefined;
  if (!strings?.length) {
    // Backend unavailable or empty | keep whatever we had, never clear it.
    return cached?.data ?? {};
  }

  const tMap = new Map<string, string>();
  ((translationsRes?.data as any[]) ?? []).forEach((r) => tMap.set(r.string_id, r.value));

  const out: Record<string, string> = {};
  strings.forEach((s: any) => {
    const ns = s.i18n_namespaces?.slug ?? "common";
    out[`${ns}.${s.key}`] = tMap.get(s.id) ?? s.source_value;
  });

  writeCache(STORAGE_KEY(code), out);
  return out;
}

function applyDirection(code: LocaleCode) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = code;
  const dir = localeList.find((l) => l.code === code)?.direction ?? "ltr";
  document.documentElement.dir = dir;
}

export async function setLocale(code: LocaleCode) {
  currentLocale = code;
  try {
    localStorage.setItem(LOCALE_KEY, code);
  } catch {
    // ignore
  }
  applyDirection(code);
  bundle = await fetchBundle(code);
  notify();
}

export async function initI18n() {
  localeList = await listLocales();
  const codes = localeList.map((l) => l.code);
  const fallback = localeList.find((l) => l.is_default)?.code ?? "en";
  const target = detectLocale(codes.length ? codes : ["en"], fallback);
  await setLocale(target);
}

export function t(key: string, vars?: Record<string, string | number>): string {
  const raw = bundle[key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : `{${k}}`));
}
