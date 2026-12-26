import { describe, it, expect, beforeEach, vi } from "vitest";

// The tracking SDK is consent gated, so grant consent before importing it.
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem("dt_telemetry_consent", "granted");
});

describe("event tracking SDK", () => {
  it("keeps a stable anonymous id and a session id", async () => {
    const { getAnonymousId, getTrackingSessionId } = await import("@/lib/tracking");
    const a1 = getAnonymousId();
    const a2 = getAnonymousId();
    expect(a1).toBe(a2);
    expect(getTrackingSessionId()).toBe(getTrackingSessionId());
    expect(a1).not.toBe(getTrackingSessionId());
  });

  it("rotates the session id after the inactivity timeout", async () => {
    const { getTrackingSessionId } = await import("@/lib/tracking");
    const first = getTrackingSessionId();
    sessionStorage.setItem("dt_track_session_ts", String(Date.now() - 31 * 60 * 1000));
    expect(getTrackingSessionId()).not.toBe(first);
  });

  it("exposes only registry-approved event names", async () => {
    const { TRACK_EVENTS } = await import("@/lib/tracking");
    for (const name of Object.values(TRACK_EVENTS)) {
      expect(name).toMatch(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/);
    }
    expect(TRACK_EVENTS.tool_run_succeeded).toBe("tool.run_succeeded");
  });

  it("batches events and posts a single flush with an idempotency key", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    // Force the fetch path rather than sendBeacon.
    const mod = await import("@/lib/tracking");
    mod.setTrackingAuth("test-token");
    mod.track(mod.TRACK_EVENTS.tool_opened, { tool_slug: "pdf-merge" });
    mod.track(mod.TRACK_EVENTS.tool_run_started, { tool_slug: "pdf-merge" });
    await mod.flush();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init.body as string);
    expect(body.events).toHaveLength(2);
    expect(init.headers["X-Idempotency-Key"]).toBeTruthy();
    expect(body.events[0].event_id).toBeTruthy();
    expect(body.events[0].sequence_number).toBeLessThan(body.events[1].sequence_number);
    mod.setTrackingAuth(null);
  });

  it("emits nothing when consent has not been granted", async () => {
    localStorage.setItem("dt_telemetry_consent", "denied");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const mod = await import("@/lib/tracking");
    mod.track(mod.TRACK_EVENTS.page_viewed, {});
    await mod.flush();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("never sends private tool input even after analytics consent", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const mod = await import("@/lib/tracking");
    mod.setTrackingAuth("test-token");
    try {
      mod.track(mod.TRACK_EVENTS.tool_run_failed, { tool_slug: "merge-pdf", filename: "private.pdf", content: "private text", password: "private-password", error_code: "Cannot read private.pdf" });
      await mod.flush();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body.events[0].properties).toEqual({ path: "/", tool_slug: "merge-pdf", error_code: "unknown" });
      expect(fetchMock.mock.calls[0][1].body).not.toContain("private");
    } finally { mod.setTrackingAuth(null); }
  });

  it("honors the browser's privacy signal even after consent was granted", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const descriptor = Object.getOwnPropertyDescriptor(navigator, "globalPrivacyControl");
    Object.defineProperty(navigator, "globalPrivacyControl", { configurable: true, value: true });
    try {
      const mod = await import("@/lib/tracking");
      mod.track(mod.TRACK_EVENTS.tool_opened, { tool_slug: "merge-pdf" });
      await mod.flush();
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      if (descriptor) Object.defineProperty(navigator, "globalPrivacyControl", descriptor);
      else delete (navigator as unknown as Record<string, unknown>).globalPrivacyControl;
    }
  });

  it("discards queued events when consent is withdrawn before an authenticated flush", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const mod = await import("@/lib/tracking");
    mod.setTrackingAuth("test-token");
    try {
      mod.track(mod.TRACK_EVENTS.tool_opened, { tool_slug: "merge-pdf" });
      localStorage.setItem("dt_telemetry_consent", "denied");
      await mod.flush();
      expect(fetchMock).not.toHaveBeenCalled();
      localStorage.setItem("dt_telemetry_consent", "granted");
      await mod.flush();
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      mod.setTrackingAuth(null);
    }
  });

  it("does not beacon queued guest events after consent is withdrawn", async () => {
    const beaconMock = vi.fn().mockReturnValue(true);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const original = Object.getOwnPropertyDescriptor(navigator, "sendBeacon");
    Object.defineProperty(navigator, "sendBeacon", { configurable: true, value: beaconMock });
    try {
      const mod = await import("@/lib/tracking");
      mod.setTrackingAuth(null);
      mod.track(mod.TRACK_EVENTS.tool_run_started, { tool_slug: "merge-pdf" });
      localStorage.removeItem("dt_telemetry_consent");
      await mod.flush();
      expect(beaconMock).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      if (original) Object.defineProperty(navigator, "sendBeacon", original);
      else delete (navigator as unknown as Record<string, unknown>).sendBeacon;
    }
  });

  it("isolates analytics network failure from tool callers", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const mod = await import("@/lib/tracking");
    mod.setTrackingAuth("test-token");
    try {
      mod.track(mod.TRACK_EVENTS.tool_run_succeeded, { tool_slug: "merge-pdf" });
      await expect(mod.flush()).resolves.toBeUndefined();
    } finally {
      mod.setTrackingAuth(null);
    }
  });
});
