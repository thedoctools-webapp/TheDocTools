// @vitest-environment node
// Volume 5 | CMS service tests
import { describe, it, expect, vi, beforeEach } from "vitest";

const rpc = vi.fn<(name: string, params?: unknown) => Promise<{ data: unknown; error: unknown }>>(async () => ({ data: null, error: null }));
const from = vi.fn<(table: string) => Record<string, unknown>>();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (t: string) => from(t), rpc: (n: string, p: unknown) => rpc(n, p), auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}));
const requireCan = vi.fn(async (_a: string, _r: unknown) => {});
vi.mock("@/lib/authz/can", () => ({ requireCan: (a: string, r: unknown) => requireCan(a, r) }));

import { pages, blocks } from "../pages";

function builder(result: { data: unknown; error: unknown } = { data: [], error: null }) {
  const b: Record<string, unknown> = {};
  const chain = () => b;
  for (const m of ["select", "insert", "update", "upsert", "delete", "eq", "is", "order"]) b[m] = vi.fn(chain);
  b.single = vi.fn(async () => result);
  b.maybeSingle = vi.fn(async () => result);
  b.then = (r: (v: unknown) => unknown) => Promise.resolve(result).then(r);
  return b;
}

beforeEach(() => {
  requireCan.mockClear();
  from.mockReset();
  rpc.mockClear();
});

describe("cms.pages authz", () => {
  it("create requires page:create", async () => {
    from.mockReturnValue(builder({ data: { id: "p1", slug: "x" }, error: null }));
    await pages.create({ slug: "x", route: "/x", title: "T" });
    expect(requireCan).toHaveBeenCalledWith("create", { type: "page" });
  });

  it("update requires page:edit", async () => {
    from.mockReturnValue(builder({ data: { id: "p1" }, error: null }));
    await pages.update("p1", { title: "N" });
    expect(requireCan).toHaveBeenCalledWith("edit", { type: "page", id: "p1" });
  });

  it("archive requires page:archive", async () => {
    from.mockReturnValue(builder({ data: null, error: null }));
    await pages.archive("p1");
    expect(requireCan).toHaveBeenCalledWith("archive", { type: "page", id: "p1" });
  });

  it("blocks.upsertMany requires page:edit", async () => {
    from.mockReturnValue(builder({ data: [], error: null }));
    await blocks.upsertMany("p1", [{ block_kind: "text", sort_order: 0, content: {} }]);
    expect(requireCan).toHaveBeenCalledWith("edit", { type: "page", id: "p1" });
  });

  it("denied create bubbles the permission error", async () => {
    requireCan.mockRejectedValueOnce(new Error("Permission denied"));
    await expect(pages.create({ slug: "x", route: "/x", title: "T" })).rejects.toThrow(/Permission denied/);
    expect(from).not.toHaveBeenCalled();
  });
});

describe("cms.pages.publish", () => {
  it("snapshots page + blocks and increments revision_no", async () => {
    const inserts: unknown[] = [];
    const updates: unknown[] = [];
    from.mockImplementation((table: string) => {
      if (table === "cms_pages") {
        const b = builder({ data: { id: "p1", latest_published_revision_no: 3 }, error: null });
        b.update = vi.fn((patch: unknown) => { updates.push(patch); return b; });
        return b;
      }
      if (table === "cms_page_blocks") return builder({ data: [{ id: "b1" }], error: null });
      if (table === "cms_revisions") {
        const b = builder({ data: null, error: null });
        b.insert = vi.fn((row: unknown) => { inserts.push(row); return Promise.resolve({ error: null }); });
        return b;
      }
      return builder();
    });

    await pages.publish("p1", "ship it");

    expect(requireCan).toHaveBeenCalledWith("publish", { type: "page", id: "p1" });
    expect(inserts[0]).toMatchObject({ aggregate_type: "cms_page", aggregate_id: "p1", revision_no: 4, is_published: true });
    expect(updates[0]).toMatchObject({ status: "published", latest_published_revision_no: 4 });
    expect(rpc).toHaveBeenCalledWith("emit_service_event", expect.objectContaining({ _event_name: "cms.page.published" }));
  });
});
