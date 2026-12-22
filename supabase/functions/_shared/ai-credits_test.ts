import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { refundAiCredits, spendAiCredits } from "./ai-credits.ts";

function db(outcomes: Record<string, { message?: string } | null | "throw">) {
  const calls: string[] = [];
  return {
    calls,
    rpc: (name: string) => {
      calls.push(name);
      const outcome = outcomes[name] ?? null;
      if (outcome === "throw") return Promise.reject(new Error("down"));
      return Promise.resolve({ data: null, error: outcome });
    },
  };
}

const spend = { userId: "user-a", amount: 1, reason: "ai_run" };

Deno.test("a user with credits is charged before the model call", async () => {
  const d = db({});
  assertEquals(await spendAiCredits(d, { ...spend, starter: true }), "ok");
  assertEquals(d.calls, ["ensure_ai_starter_credits", "debit_ai_credits"]);
});

Deno.test("a user with no credits left is refused", async () => {
  assertEquals(await spendAiCredits(db({ debit_ai_credits: { message: "insufficient_credits" } }), spend), "insufficient");
});

Deno.test("a charge that cannot be confirmed is refused, not waved through", async () => {
  assertEquals(await spendAiCredits(db({ debit_ai_credits: { message: "column missing" } }), spend), "unavailable");
  assertEquals(await spendAiCredits(db({ debit_ai_credits: "throw" }), spend), "unavailable");
  const d = db({ ensure_ai_starter_credits: { message: "boom" } });
  assertEquals(await spendAiCredits(d, { ...spend, starter: true }), "unavailable");
  assertEquals(d.calls, ["ensure_ai_starter_credits"]);
});

Deno.test("a failed model call hands the credits back", async () => {
  assertEquals(await refundAiCredits(db({}), spend), true);
  assertEquals(await refundAiCredits(db({ refund_ai_credits: { message: "x" } }), spend), false);
});
