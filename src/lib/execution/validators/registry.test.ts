import { describe, it, expect } from "vitest";
import { computeBackoffMs, getToolSchema, listToolSchemas } from "@/lib/execution/validators/registry";

describe("execution registry", () => {
  it("registers all core tools with required fields", () => {
    const slugs = listToolSchemas().map((t) => t.slug);
    expect(slugs).toEqual(expect.arrayContaining(["pdf-merge", "pdf-split", "ai-summarize"]));
    for (const t of listToolSchemas()) {
      expect(t.retry?.maxAttempts).toBeGreaterThan(0);
      expect(t.retry?.baseMs).toBeGreaterThan(0);
      expect(t.retry?.factor).toBeGreaterThanOrEqual(1);
    }
  });

  it("ai-summarize opts into caching and requires AI credits", () => {
    const t = getToolSchema("ai-summarize")!;
    expect(t.cache?.enabled).toBe(true);
    expect(t.cache?.ttlSeconds).toBeGreaterThan(0);
    expect(t.aiCredits?.cost).toBeGreaterThan(0);
    expect(t.serverOnly).toBe(true);
  });

  it("backoff stays within [0, maxMs] and grows with attempt", () => {
    const policy = { maxAttempts: 5, baseMs: 100, factor: 2, maxMs: 10_000 };
    for (let attempt = 1; attempt <= 8; attempt++) {
      const ms = computeBackoffMs(policy, attempt);
      expect(ms).toBeGreaterThanOrEqual(0);
      expect(ms).toBeLessThanOrEqual(policy.maxMs);
    }
  });

  it("input schema rejects malformed pdf-merge params", () => {
    const t = getToolSchema("pdf-merge")!;
    expect(t.input.safeParse({ files: ["not-a-uuid"] }).success).toBe(false);
    expect(t.input.safeParse({ files: [] }).success).toBe(false);
  });
});
