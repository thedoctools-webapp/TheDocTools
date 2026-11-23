import { assertEquals, assertMatch } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createDeviceUserCode, normalizeDeviceUserCode } from "./device-user-code.ts";

Deno.test("device user codes contain 16 random symbols in readable groups", () => {
  const code = createDeviceUserCode();
  assertMatch(code, /^[A-HJ-NP-Z2-9]{4}(?:-[A-HJ-NP-Z2-9]{4}){3}$/);
  assertEquals(normalizeDeviceUserCode(code), code);
});

Deno.test("device user code normalization accepts still-live eight-symbol codes", () => {
  assertEquals(normalizeDeviceUserCode("abcd-2345"), "ABCD-2345");
});

Deno.test("device user code normalization rejects malformed or ambiguous values", () => {
  assertEquals(normalizeDeviceUserCode("ABCD-1234"), null);
  assertEquals(normalizeDeviceUserCode("not a device code"), null);
});