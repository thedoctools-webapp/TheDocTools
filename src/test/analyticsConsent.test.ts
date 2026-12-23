import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession } } }));

beforeEach(() => {
  vi.resetModules();
  getSession.mockReset();
  vi.useFakeTimers();
  localStorage.clear();
  localStorage.setItem("dt_telemetry_consent", "granted");
  getSession.mockResolvedValue({ data: { session: { access_token: "test-token" } } });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}")));
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("legacy analytics consent boundaries", () => {
  it("drops a queued legacy event after consent withdrawal and does not replay it", async () => {
    const mod = await import("@/lib/analytics");
    mod.trackEvent("tool.start", { tool_slug: "merge-pdf" });
    localStorage.setItem("dt_telemetry_consent", "denied");
    await vi.advanceTimersByTimeAsync(2000);
    expect(fetch).not.toHaveBeenCalled();
    localStorage.setItem("dt_telemetry_consent", "granted");
    mod.trackEvent("tool.success");
    await vi.advanceTimersByTimeAsync(2000);
    expect(fetch).toHaveBeenCalledTimes(1);
    const body = JSON.parse(vi.mocked(fetch).mock.calls[0][1]!.body as string);
    expect(body.events.map((event: { name: string }) => event.name)).toEqual(["tool.success"]);
  });
  it("checks consent again after the asynchronous session lookup", async () => {
    getSession.mockImplementation(async () => {
      localStorage.setItem("dt_telemetry_consent", "denied");
      return { data: { session: { access_token: "test-token" } } };
    });
    const mod = await import("@/lib/analytics");
    mod.trackPageView("/merge-pdf");
    await vi.advanceTimersByTimeAsync(2000);
    expect(getSession).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("never queues product analytics without consent", async () => {
    const mod = await import("@/lib/analytics/track");
    localStorage.setItem("dt_telemetry_consent", "denied");
    mod.track("tool.start");
    localStorage.setItem("dt_telemetry_consent", "granted");
    mod.flush();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("discards product analytics queued before consent withdrawal", async () => {
    const mod = await import("@/lib/analytics/track");
    mod.track("tool.start");
    localStorage.setItem("dt_telemetry_consent", "denied");
    mod.flush();
    localStorage.setItem("dt_telemetry_consent", "granted");
    mod.flush();
    expect(fetch).not.toHaveBeenCalled();
  });
});