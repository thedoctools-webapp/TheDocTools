// Wave M - User personalization store. Layered on top of next-themes (which
// still owns light/dark/system) so the app has one canonical place to
// read/write user-controlled preferences that persist across sessions:
//
//   - accent   : primary hue override (blue|violet|emerald|rose|amber)
//   - density  : comfortable | compact | cozy (affects PageContainer + StatCard spacing later)
//   - motion   : system | reduced (forces prefers-reduced-motion when "reduced")
//
// Preferences are written to localStorage AND reflected on <html> via
// `data-accent`, `data-density`, `data-motion` so CSS in index.css can
// respond without every component subscribing.
import * as React from "react";

export type AccentKey = "blue" | "violet" | "emerald" | "rose" | "amber";
export type DensityKey = "comfortable" | "cozy" | "compact";
export type MotionKey = "system" | "reduced";

export interface Preferences {
  accent: AccentKey;
  density: DensityKey;
  motion: MotionKey;
}

const DEFAULTS: Preferences = { accent: "blue", density: "comfortable", motion: "system" };
const STORAGE_KEY = "doctools:prefs";

interface PrefsContextValue extends Preferences {
  setAccent: (a: AccentKey) => void;
  setDensity: (d: DensityKey) => void;
  setMotion: (m: MotionKey) => void;
  reset: () => void;
}

const PrefsContext = React.createContext<PrefsContextValue | null>(null);

function read(): Preferences {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Preferences>) };
  } catch {
    return DEFAULTS;
  }
}

function apply(prefs: Preferences) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.accent = prefs.accent;
  root.dataset.density = prefs.density;
  root.dataset.motion = prefs.motion;
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = React.useState<Preferences>(() => read());

  React.useEffect(() => {
    apply(prefs);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      /* storage unavailable */
    }
  }, [prefs]);

  const value = React.useMemo<PrefsContextValue>(
    () => ({
      ...prefs,
      setAccent: (accent) => setPrefs((p) => ({ ...p, accent })),
      setDensity: (density) => setPrefs((p) => ({ ...p, density })),
      setMotion: (motion) => setPrefs((p) => ({ ...p, motion })),
      reset: () => setPrefs(DEFAULTS),
    }),
    [prefs],
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePreferences(): PrefsContextValue {
  const ctx = React.useContext(PrefsContext);
  if (!ctx) throw new Error("usePreferences must be used within PreferencesProvider");
  return ctx;
}
