// Phase 14 | i18n SDK — loads translations from Supabase, caches per-locale
// bundles in localStorage, and exposes a synchronous t() helper.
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
const CACHE_TTL_MS = 5 * 60 * 1000;

let currentLocale: LocaleCode = "en";
let bundle: Record<string, string> = {};
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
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
  const { data } = await supabase
    .from("i18n_locales")
    .select("code,name,native_name,direction,is_default,is_enabled")
    .eq("is_enabled", true)
    .order("is_default", { ascending: false });
  return (data ?? []) as Locale[];
}

async function fetchBundle(code: LocaleCode): Promise<Record<string, string>> {
  const cacheRaw = (() => {
    try {
      return localStorage.getItem(STORAGE_KEY(code));
    } catch {
      return null;
    }
  })();
  if (cacheRaw) {
    try {
      const cached = JSON.parse(cacheRaw) as { at: number; data: Record<string, string> };
      if (Date.now() - cached.at < CACHE_TTL_MS) return cached.data;
    } catch {
      // ignore
    }
  }

  const { data: strings } = await supabase
    .from("i18n_strings")
    .select("id,key,source_value,namespace_id,i18n_namespaces(slug)");
  const { data: translations } = await supabase
    .from("i18n_translations")
    .select("string_id,value,status")
    .eq("locale_code", code)
    .in("status", ["translated", "reviewed"]);

  const tMap = new Map<string, string>();
  (translations ?? []).forEach((r: any) => tMap.set(r.string_id, r.value));

  const out: Record<string, string> = {};
  (strings ?? []).forEach((s: any) => {
    const ns = s.i18n_namespaces?.slug ?? "common";
    const fullKey = `${ns}.${s.key}`;
    out[fullKey] = tMap.get(s.id) ?? s.source_value;
  });

  try {
    localStorage.setItem(STORAGE_KEY(code), JSON.stringify({ at: Date.now(), data: out }));
  } catch {
    // ignore
  }
  return out;
}

export async function setLocale(code: LocaleCode) {
  currentLocale = code;
  try {
    localStorage.setItem(LOCALE_KEY, code);
  } catch {
    // ignore
  }
  bundle = await fetchBundle(code);
  if (typeof document !== "undefined") {
    document.documentElement.lang = code;
    const { data } = await supabase
      .from("i18n_locales")
      .select("direction")
      .eq("code", code)
      .maybeSingle();
    document.documentElement.dir = (data?.direction as string) ?? "ltr";
  }
  notify();
}

export async function initI18n() {
  const locales = await listLocales();
  const codes = locales.map((l) => l.code);
  const fallback = locales.find((l) => l.is_default)?.code ?? "en";
  const target = detectLocale(codes.length ? codes : ["en"], fallback);
  await setLocale(target);
}

export function t(key: string, vars?: Record<string, string | number>): string {
  const raw = bundle[key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : `{${k}}`));
}
