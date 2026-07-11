// Volume 8 | Billing + Notifications service smoke tests.
// Verifies module surface + query shape without hitting the network.
import { describe, it, expect, vi, beforeEach } from "vitest";

const chain = () => {
  const c: any = {};
  const methods = [
    "select", "eq", "gte", "order", "limit", "insert", "update", "upsert", "is",
  ];
  for (const m of methods) c[m] = vi.fn(() => c);
  c.maybeSingle = vi.fn(async () => ({ data: null, error: null }));
  c.then = undefined;
  return c;
};

const state: { last?: any } = {};

vi.mock("@/integrations/supabase/client", () => {
  return {
    supabase: {
      from: vi.fn((_t: string) => {
        const c = chain();
        // default resolved value for terminal awaits
        (c as any).select = vi.fn(() => {
          const inner = chain();
          (inner as any).then = (res: any) => res({ data: [], error: null, count: 0 });
          return inner;
        });
        state.last = c;
        return c;
      }),
      rpc: vi.fn(async () => ({ data: { ok: true }, error: null })),
    },
  };
});

describe("billing service surface", () => {
  beforeEach(() => vi.clearAllMocks());

  it("exports the expected namespaces", async () => {
    const mod = await import("../../billing/index");
    expect(mod.plans).toBeDefined();
    expect(mod.subscriptions).toBeDefined();
    expect(mod.invoices).toBeDefined();
    expect(mod.paymentMethods).toBeDefined();
    expect(mod.coupons).toBeDefined();
    expect(mod.usage).toBeDefined();
    expect(mod.credits).toBeDefined();
  });

  it("coupons.redeem calls the redeem_coupon rpc", async () => {
    const { coupons } = await import("../../billing/index");
    const { supabase } = await import("@/integrations/supabase/client");
    await coupons.redeem("SAVE10", "ws-1");
    expect((supabase as any).rpc).toHaveBeenCalledWith("redeem_coupon", {
      _code: "SAVE10",
      _workspace_id: "ws-1",
    });
  });
});

describe("notifications service surface", () => {
  beforeEach(() => vi.clearAllMocks());

  it("exports the expected namespaces", async () => {
    const mod = await import("../../notifications/index");
    expect(mod.inbox).toBeDefined();
    expect(mod.preferences).toBeDefined();
    expect(mod.templates).toBeDefined();
    expect(mod.dispatch).toBeDefined();
    expect(mod.unsubscribe).toBeDefined();
  });

  it("unsubscribe.redeem calls consume_unsubscribe_token rpc", async () => {
    const { unsubscribe } = await import("../../notifications/index");
    const { supabase } = await import("@/integrations/supabase/client");
    await unsubscribe.redeem("tok_abc");
    expect((supabase as any).rpc).toHaveBeenCalledWith("consume_unsubscribe_token", {
      _token: "tok_abc",
    });
  });
});
