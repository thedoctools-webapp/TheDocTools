export type AccentKey = "blue" | "violet" | "emerald" | "rose" | "amber";
export type DensityKey = "comfortable" | "cozy" | "compact";
export type MotionKey = "system" | "reduced";

export interface Preferences {
  accent: AccentKey;
  density: DensityKey;
  motion: MotionKey;
}

export const DEFAULT_INTERFACE_PREFERENCES: Preferences = {
  accent: "blue", density: "comfortable", motion: "system",
};

/** Only supported interface settings cross the persistence boundary. */
export function parseInterfacePreferences(value: unknown): Preferences {
  const defaults = DEFAULT_INTERFACE_PREFERENCES;
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ...defaults };
  const input = value as Record<string, unknown>;
  const own = (key: string) => Object.prototype.hasOwnProperty.call(input, key) ? input[key] : undefined;
  const accent = own("accent");
  const density = own("density");
  const motion = own("motion");
  return {
    accent: ["blue", "violet", "emerald", "rose", "amber"].includes(accent as string) ? accent as AccentKey : defaults.accent,
    density: ["comfortable", "cozy", "compact"].includes(density as string) ? density as DensityKey : defaults.density,
    motion: ["system", "reduced"].includes(motion as string) ? motion as MotionKey : defaults.motion,
  };
}