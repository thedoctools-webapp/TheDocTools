import { describe, expect, it } from "vitest";
import { DEFAULT_INTERFACE_PREFERENCES, parseInterfacePreferences } from "./interfacePreferences";

describe("validated interface preferences", () => {
  it.each([null, undefined, [], "compact", 42])("uses sensible defaults for non-object input %s", (value) => {
    expect(parseInterfacePreferences(value)).toEqual(DEFAULT_INTERFACE_PREFERENCES);
  });
  it("preserves supported settings", () => {
    expect(parseInterfacePreferences({ accent: "rose", density: "compact", motion: "reduced" }))
      .toEqual({ accent: "rose", density: "compact", motion: "reduced" });
  });
  it("defaults invalid fields without losing valid fields", () => {
    expect(parseInterfacePreferences({ accent: "unknown", density: "cozy", motion: null }))
      .toEqual({ accent: "blue", density: "cozy", motion: "system" });
  });
  it("discards unsupported keys and inherited settings", () => {
    const value = Object.assign(Object.create({ accent: "rose" }), { density: "compact", filename: "private.pdf" });
    expect(parseInterfacePreferences(value)).toEqual({ accent: "blue", density: "compact", motion: "system" });
  });
});