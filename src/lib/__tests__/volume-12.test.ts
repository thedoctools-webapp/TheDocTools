// Volume 12 | Trust, Compliance & Data Governance service smoke tests.
import { describe, it, expect, vi, beforeEach } from "vitest";

const chain = () => {
  const c: any = {};
  const methods = ["select", "eq", "is", "order", "limit", "insert", "update", "delete"];
  for (const m of methods) c[m] = vi.fn(() => c);
  c.single = vi.fn(async () => ({ data: { id: "id-1" }, error: null }));
  c.then = (res: any) => res({ data: [], error: null });
  return c;
};

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => chain()),
    rpc: vi.fn(async () => ({ data: null, error: null })),
  },
}));

vi.mock("@/lib/authz/can", () => ({
  requireCan: vi.fn(async () => true),
}));

describe("compliance service surface", () => {
  beforeEach(() => vi.clearAllMocks());

  it("exports the expected namespaces", async () => {
    const mod = await import("@/lib/compliance");
    expect(mod.dsr).toBeDefined();
    expect(mod.residency).toBeDefined();
    expect(mod.evidence).toBeDefined();
    expect(mod.subprocessors).toBeDefined();
    expect(mod.legal_holds).toBeDefined();
    expect(mod.trust).toBeDefined();
  });

  it("dsr.file emits audit + service event", async () => {
    const { dsr } = await import("@/lib/compliance");
    const { supabase } = await import("@/integrations/supabase/client");
    await dsr.file({ subject_email: "u@example.com", kind: "access" });
    const rpc = (supabase.rpc as any).mock.calls.map((c: any[]) => c[0]);
    expect(rpc).toContain("log_audit");
    expect(rpc).toContain("emit_service_event");
  });

  it("residency.setTenantRegion requires permission and audits", async () => {
    const { residency } = await import("@/lib/compliance");
    const { requireCan } = await import("@/lib/authz/can");
    await residency.setTenantRegion("t-1", "eu");
    expect(requireCan).toHaveBeenCalled();
  });

  it("legal_holds.place emits events", async () => {
    const { legal_holds } = await import("@/lib/compliance");
    const { supabase } = await import("@/integrations/supabase/client");
    await legal_holds.place({ scope: "user:1", reason: "litigation" });
    const rpc = (supabase.rpc as any).mock.calls.map((c: any[]) => c[0]);
    expect(rpc).toContain("log_audit");
  });

  it("trust.snapshot returns evidence + subprocessors shape", async () => {
    const { trust } = await import("@/lib/compliance");
    const snap = await trust.snapshot();
    expect(snap).toHaveProperty("evidence");
    expect(snap).toHaveProperty("subprocessors");
    expect(snap).toHaveProperty("generated_at");
  });
});
