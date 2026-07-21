// Phase 14 | React hook wrapping the i18n SDK.
import { useEffect, useState, useCallback } from "react";
import { subscribeI18n, t as tFn, getLocale, setLocale } from "@/lib/i18n";

export function useTranslation() {
  const [locale, setLocaleState] = useState(getLocale());
  useEffect(() => subscribeI18n(() => setLocaleState(getLocale())), []);
  const t = useCallback((key: string, vars?: Record<string, string | number>) => tFn(key, vars), [locale]);
  return { t, locale, setLocale };
}
