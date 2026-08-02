import { describe, expect, it } from "vitest";
import {
  verifyWebhookSignature,
  hmacSha256Hex,
  timingSafeEqual,
  isRetryableStatus,
  nextRetryDelayMs,
  WEBHOOK_REPLAY_WINDOW_SECONDS,
} from "@/lib/webhooks/verify";

const SECRET = "whsec_test_key";

async function signed(body: string, secret = SECRET, t = 1_800_000_000) {
  return { header: `t=${t},v1=${await hmacSha256Hex(secret, `${t}.${body}`)}`, t };
}

describe("webhook signature engine", () => {
  it("accepts a correctly signed payload inside the replay window", async () => {
    const body = JSON.stringify({ id: "evt_1", type: "file.uploaded" });
    const { header, t } = await signed(body);
    expect(await verifyWebhookSignature(header, body, SECRET, t)).toEqual({ ok: true, timestamp: t });
  });

  it("rejects a tampered payload", async () => {
    const body = JSON.stringify({ id: "evt_1", amount: 10 });
    const { header, t } = await signed(body);
    const res = await verifyWebhookSignature(header, JSON.stringify({ id: "evt_1", amount: 1000 }), SECRET, t);
    expect(res).toMatchObject({ ok: false, reason: "signature_mismatch" });
  });

  it("rejects the wrong secret", async () => {
    const body = "{}";
    const { header, t } = await signed(body);
    expect((await verifyWebhookSignature(header, body, "whsec_other", t)).ok).toBe(false);
  });

  it("rejects replays outside the timestamp window", async () => {
    const body = "{}";
    const { header, t } = await signed(body);
    const res = await verifyWebhookSignature(header, body, SECRET, t + WEBHOOK_REPLAY_WINDOW_SECONDS + 1);
    expect(res).toMatchObject({ ok: false, reason: "timestamp_out_of_window" });
  });

  it("accepts either key during secret rotation", async () => {
    const body = '{"id":"evt_2"}';
    const t = 1_800_000_000;
    const older = await hmacSha256Hex("whsec_old", `${t}.${body}`);
    const newer = await hmacSha256Hex("whsec_new", `${t}.${body}`);
    const header = `t=${t},v1=${older},v1=${newer}`;
    expect((await verifyWebhookSignature(header, body, "whsec_old", t)).ok).toBe(true);
    expect((await verifyWebhookSignature(header, body, "whsec_new", t)).ok).toBe(true);
    expect((await verifyWebhookSignature(header, body, "whsec_third", t)).ok).toBe(false);
  });

  it("rejects malformed headers", async () => {
    expect(await verifyWebhookSignature(null, "{}", SECRET)).toMatchObject({ ok: false, reason: "missing_header" });
    expect(await verifyWebhookSignature("v1=abc", "{}", SECRET)).toMatchObject({ ok: false, reason: "missing_timestamp" });
    expect(await verifyWebhookSignature("t=1800000000", "{}", SECRET, 1_800_000_000))
      .toMatchObject({ ok: false, reason: "missing_signature" });
  });

  it("compares in constant time without false positives", () => {
    expect(timingSafeEqual("abc", "abc")).toBe(true);
    expect(timingSafeEqual("abc", "abd")).toBe(false);
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
  });
});

describe("retry engine semantics", () => {
  it("retries transient failures only", () => {
    for (const s of [null, 408, 425, 429, 500, 502, 503, 504]) {
      expect(isRetryableStatus(s as number | null)).toBe(true);
    }
    for (const s of [200, 201, 204, 400, 401, 403, 404, 409, 410, 422]) {
      expect(isRetryableStatus(s)).toBe(false);
    }
  });

  it("backs off exponentially and caps out", () => {
    expect(nextRetryDelayMs(1, 30_000)).toBe(30_000);
    expect(nextRetryDelayMs(2, 30_000)).toBe(60_000);
    expect(nextRetryDelayMs(3, 30_000)).toBe(120_000);
    expect(nextRetryDelayMs(20, 30_000, 21_600_000)).toBe(21_600_000);
  });

  it("applies jitter within +/-25%", () => {
    const base = nextRetryDelayMs(3, 30_000);
    expect(nextRetryDelayMs(3, 30_000, 21_600_000, 0.75)).toBe(base * 0.75);
    expect(nextRetryDelayMs(3, 30_000, 21_600_000, 1.25)).toBe(base * 1.25);
  });
});
