import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { recordAiRunBeforeCall } from "./ai-run-record.ts";

function writer(outcomes: Array<{ id?: string; error?: string }>) {
  const rows: Record<string, unknown>[] = [];
  return {
    rows,
    from: () => ({
      insert: (row: Record<string, unknown>) => ({
        select: () => ({
          single: () => {
            rows.push(row);
            const next = outcomes.shift() ?? { error: "none left" };
            return Promise.resolve({ data: next.id ? { id: next.id } : null, error: next.error ?? null });
          },
        }),
      }),
    }),
  };
}

const base = { user_id: "user-a", model: "m", input: [], cost_credits: 1 };

Deno.test("a run is recorded once when its labels are real", async () => {
  const w = writer([{ id: "run-1" }]);
  assertEquals(await recordAiRunBeforeCall(w, { ...base, tool_id: "tool", prompt_id: null }), "run-1");
  assertEquals(w.rows.length, 1);
});

Deno.test("a made-up tool label is dropped and the run still counts", async () => {
  const w = writer([{ error: "foreign key" }, { id: "run-2" }]);
  assertEquals(await recordAiRunBeforeCall(w, { ...base, tool_id: "made-up", prompt_id: "made-up" }), "run-2");
  assertEquals(w.rows[1].tool_id, null);
  assertEquals(w.rows[1].prompt_id, null);
});

Deno.test("a run that cannot be recorded is reported so it is not sent", async () => {
  const w = writer([{ error: "down" }]);
  assertEquals(await recordAiRunBeforeCall(w, { ...base, tool_id: null, prompt_id: null }), null);
});
