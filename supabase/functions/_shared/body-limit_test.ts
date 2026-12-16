import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { readJsonCapped } from "./body-limit.ts";

const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request("https://x.test/", { method: "POST", body, headers });

Deno.test("a submission within the limit is read", async () => {
  assertEquals(await readJsonCapped(post('{"a":1}'), 100), { ok: true, value: { a: 1 }, bytes: 7 });
});

Deno.test("a submission over the limit is refused, even with no declared length", async () => {
  const big = new ReadableStream<Uint8Array>({
    start(c) { for (let i = 0; i < 10; i++) c.enqueue(new Uint8Array(1000).fill(0x20)); c.close(); },
  });
  assertEquals(await readJsonCapped(post(big), 5000), { ok: false, reason: "too_large" });
  assertEquals(await readJsonCapped(post("{}", { "content-length": "999999" }), 5000), { ok: false, reason: "too_large" });
});

Deno.test("text that is not JSON is refused", async () => {
  assertEquals(await readJsonCapped(post("not json"), 100), { ok: false, reason: "invalid_json" });
});
