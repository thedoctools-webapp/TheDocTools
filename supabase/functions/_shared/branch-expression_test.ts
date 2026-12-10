import { BranchExpressionError, evaluateBranchExpression as run } from "./branch-expression.ts";

const ctx = { input: { score: 7, status: "paid", items: [{ sku: "a" }, { sku: "b" }], nested: { ok: true, "odd key": 1 }, text: "hello" }, runInput: { limit: 5, flag: false } };
const yes = (expr: string) => { if (run(expr, ctx) !== true) throw new Error(`expected true: ${expr}`); };
const no = (expr: string) => { if (run(expr, ctx) !== false) throw new Error(`expected false: ${expr}`); };
const refused = (expr: string) => {
  try { run(expr, ctx); } catch (error) { if (error instanceof BranchExpressionError) return; throw error; }
  throw new Error(`expected a refusal: ${expr}`);
};

Deno.test("branch conditions compare input and run input", () => {
  yes("input.score > runInput.limit");
  yes("input.score >= 7 && input.status === 'paid'");
  yes('input.status == "paid" || input.score < 0');
  no("input.score < runInput.limit");
  no("input.status !== 'paid'");
  yes("!runInput.flag");
  yes("input.nested.ok");
  yes("input.items.length === 2 && input.items[1].sku == 'b'");
  yes("input.nested['odd key'] === 1");
  yes("input.text.length == 5");
  yes("(input.score) > -1 || false");
  yes("input.score == '7'");
  no("input.score === '7'");
  yes("-input.score < 0");
});

Deno.test("missing values are simply not true", () => {
  no("input.missing");
  no("input.missing.deeper.still > 1");
  no("input.items[9].sku == 'a'");
  yes("input.missing == null");
});

Deno.test("only the data's own properties can be read", () => {
  no("input.constructor");
  no("input.__proto__");
  no("input.items.constructor");
  no("input.toString");
  no("input.text.constructor");
  no("input['constructor']");
});

Deno.test("anything that is not a comparison is refused, never run", () => {
  for (const expr of [
    "Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')",
    "globalThis",
    "input.constructor.constructor('return 1')()",
    "input.items.map(x => x)",
    "(() => 1)()",
    "input.score = 1",
    "input.score; 1",
    "`${input.score}`",
    "new Date()",
    "fetch('https://example.com')",
    "process.exit()",
    "input.score +",
    "input.score - 0 > 1",
    "input.",
    "input[input.score]",
    "'unclosed",
    "",
    "   ",
    "(".repeat(60) + "true" + ")".repeat(60),
    "input.score > 1 " + "&& true ".repeat(80),
  ]) refused(expr);
});
