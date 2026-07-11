// Volume 11 | Developer Platform service smoke tests.
import { describe, it, expect, vi, beforeEach } from "vitest";

const chain = () => {
  const c: any = {};
  const methods = ["select", "eq", "order", "limit", "insert", "update", "delete"];
  for (const m of methods) c[m] = vi.fn(() => c);
  c.single = vi.fn(async () => ({ data: { id: "id-1" }, error: null }));
  c.maybeSingle = vi.fn(async () => ({ data: null, error: null }));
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

describe("developer platform service surface", () => {
  beforeEach(() => vi.clearAllMocks());

  it("exports the expected namespaces", async () => {
    const mod = await import("@/lib/developer");
    expect(mod.api_keys).toBeDefined();
    expect(mod.webhooks).toBeDefined();
    expect(mod.oauth_apps).toBeDefined();
    expect(mod.marketplace).toBeDefined();
    expect(mod.developers).toBeDefined();
  });

  it("api_keys.create emits audit + service event", async () => {
    const { api_keys } = await import("@/lib/developer");
    const { supabase } = await import("@/integrations/supabase/client");
    await api_keys.create({ name: "k", scopes: ["read"] });
    const rpcs = (supabase as any).rpc.mock.calls.map((c: any[]) => c[0]);
    expect(rpcs).toContain("log_audit");
    expect(rpcs).toContain("emit_service_event");
  });

  it("oauth_apps.approve requires permission", async () => {
    const { oauth_apps } = await import("@/lib/developer");
    const { requireCan } = await import("@/lib/authz/can");
    await oauth_apps.approve("app-1");
    expect(requireCan).toHaveBeenCalled();
  });

  it("marketplace.install writes an install row", async () => {
    const { marketplace } = await import("@/lib/developer");
    const { supabase } = await import("@/integrations/supabase/client");
    await marketplace.install({ listing_id: "l", workspace_id: "w", scopes: [] });
    expect((supabase as any).from).toHaveBeenCalledWith("listing_installs");
  });
});
