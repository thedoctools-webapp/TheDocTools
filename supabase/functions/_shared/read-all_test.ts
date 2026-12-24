import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { IncompleteReadError, readAllRows } from "./read-all.ts";

const pager = (all: number[], cap: number) => (from: number, to: number) =>
  Promise.resolve({ data: all.slice(from, Math.min(to + 1, from + cap)), error: null });

Deno.test("an export reads past the 1,000 row response cap", async () => {
  const all = Array.from({ length: 2500 }, (_, i) => i);
  assertEquals(await readAllRows("audit_logs", pager(all, 1000)), all);
});

Deno.test("a short response does not end the read early", async () => {
  const all = Array.from({ length: 250 }, (_, i) => i);
  assertEquals(await readAllRows("tenants", pager(all, 100), { pageSize: 1000 }), all);
});

Deno.test("a failed read raises instead of returning part of the list", async () => {
  let n = 0;
  const err = await assertRejects(
    () =>
      readAllRows("dsr_requests", () =>
        Promise.resolve(n++ === 0 ? { data: [1], error: null } : { data: null, error: { message: "timeout" } })),
    IncompleteReadError,
  );
  assertEquals(err.reason, "read_failed");
});

Deno.test("a list over the size limit is refused, not cut short", async () => {
  const all = Array.from({ length: 30 }, (_, i) => i);
  const err = await assertRejects(
    () => readAllRows("audit_logs", pager(all, 10), { pageSize: 10, maxRows: 20 }),
    IncompleteReadError,
  );
  assertEquals(err.reason, "too_many_rows");
});
