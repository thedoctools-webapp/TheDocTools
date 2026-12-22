/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the supabase client BEFORE importing SUT
const invokeMock = vi.fn();
const fetchMock = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => invokeMock(...args) },
    auth: {
      getUser: async () => ({ data: { user: { id: "u1" } } }),
      getSession: async () => ({ data: { session: { access_token: "token-1" } }, error: null }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: { bytes_used: 100, bytes_limit: 1000, files_count: 2 } }) }),
      }),
    }),
  },
}));

// Mock checksum to avoid crypto.subtle in jsdom
vi.mock("../checksum", () => ({ sha256Hex: async () => "deadbeef" }));

// Mock telemetry so tests don't hit logger/network
vi.mock("../telemetry", () => ({
  withTiming: async (_op: string, fn: () => Promise<unknown>) => fn(),
  trackFileOp: vi.fn(),
}));

import { deleteFile, getDownloadUrl, getQuota, uploadFile } from "../client";

class FakeXHR {
  upload = { onprogress: null as ((e: ProgressEvent) => void) | null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  status = 200;
  open() {}
  setRequestHeader() {}
  send() { setTimeout(() => this.onload?.(), 0); }
  abort() {}
}

beforeEach(() => {
  invokeMock.mockReset();
  fetchMock.mockReset();
  global.fetch = fetchMock;
  Object.defineProperty(URL, "createObjectURL", { value: vi.fn(() => "blob:private-download"), configurable: true });
  Object.defineProperty(URL, "revokeObjectURL", { value: vi.fn(), configurable: true });
  // @ts-expect-error jsdom
  global.XMLHttpRequest = FakeXHR;
});

describe("file platform client", () => {
  it("uploads: init -> PUT -> complete", async () => {
    invokeMock
      .mockResolvedValueOnce({ data: { session_id: "s1", upload_url: "https://x", bucket: "user-files", storage_path: "p", token: "t", expires_in: 60 }, error: null })
      .mockResolvedValueOnce({ data: { asset: { id: "a1" }, version_id: "v1" }, error: null });
    const file = new File(["hello"], "hello.txt", { type: "text/plain" });
    const res = await uploadFile(file);
    expect(res.version_id).toBe("v1");
    expect(invokeMock).toHaveBeenCalledTimes(2);
    expect(invokeMock.mock.calls[0][0]).toBe("file-upload-init");
    expect(invokeMock.mock.calls[1][0]).toBe("file-upload-complete");
  });

  it("throws when edge function returns error", async () => {
    invokeMock.mockResolvedValueOnce({ data: null, error: { message: "quota_exceeded" } });
    const file = new File(["hi"], "h.txt");
    await expect(uploadFile(file)).rejects.toThrow("quota_exceeded");
  });

  it("downloads through the authorized handler and returns only a browser-local URL", async () => {
    fetchMock.mockResolvedValueOnce(new Response(new Blob(["file"]), {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    }));
    expect(await getDownloadUrl("a1")).toBe("blob:private-download");
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/functions\/v1\/file-download$/);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer token-1");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ asset_id: "a1" });
    expect(invokeMock).not.toHaveBeenCalled();
  });

  it("deletes soft by default", async () => {
    invokeMock.mockResolvedValueOnce({ data: { ok: true }, error: null });
    await deleteFile("a1");
    expect(invokeMock.mock.calls[0][1].body).toEqual({ asset_id: "a1", hard: false });
  });

  it("reads quota", async () => {
    const q = await getQuota();
    expect(q.used_bytes).toBe(100);
    expect(q.quota_bytes).toBe(1000);
    expect(q.file_count).toBe(2);
  });
});
