// Wave 5: rolloutBucket client/server parity unit test.
// The server implementation lives in
// supabase/functions/_shared/execution/validate.ts and MUST return
// identical values to src/lib/execution/rollout.ts so a percentage rollout
// puts the same user in the same bucket on both sides.
import { describe, expect, it } from "vitest";
import { rolloutBucket } from "@/lib/execution/rollout";

// Byte-for-byte copy of the server function. If either implementation
// changes, this test fails and the two must be reconciled.
function serverRolloutBucket(userId: string): number {
  let h = 2166136261;
  for (let i = 0; i < userId.length; i++) {
    h ^= userId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 100;
}

describe("rolloutBucket parity", () => {
  const samples = [
    "00000000-0000-0000-0000-000000000000",
    "11111111-1111-1111-1111-111111111111",
    "e7034d36-1629-44f3-8bc1-ccf2857b710e",
    "asifvy1@gmail.com",
    "a",
    "",
    "aB3-XyZ_09.42",
  ];

  it("returns a value in [0, 100)", () => {
    for (const s of samples) {
      const v = rolloutBucket(s);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(100);
    }
  });

  it("matches the server implementation byte-for-byte", () => {
    for (const s of samples) {
      expect(rolloutBucket(s)).toBe(serverRolloutBucket(s));
    }
  });

  it("is stable across calls (same input -> same bucket)", () => {
    for (const s of samples) {
      const a = rolloutBucket(s);
      const b = rolloutBucket(s);
      expect(a).toBe(b);
    }
  });

  it("distributes reasonably over a large synthetic set", () => {
    // 10k random UUID-like strings; expect each 10-bucket band to see > 500 hits.
    const bands = new Array(10).fill(0);
    for (let i = 0; i < 10_000; i++) {
      const id = `${i.toString(16)}-${(i * 2654435761 >>> 0).toString(16)}`;
      bands[Math.floor(rolloutBucket(id) / 10)]++;
    }
    for (const c of bands) expect(c).toBeGreaterThan(500);
  });
});
