import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";

const invokeMock = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invokeMock(...args) } },
}));

import SharePage from "../SharePage";
import { shareUrl } from "@/lib/files";

const open = (token = "abc123") =>
  render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[`/share/${token}`]}>
        <Routes>
          <Route path="/share/:token" element={<SharePage />} />
        </Routes>
      </MemoryRouter>
    </HelmetProvider>,
  );

function httpError(status: number, body: Record<string, unknown>) {
  return {
    data: null,
    error: Object.assign(new Error("Edge Function returned a non-2xx status code"), {
      context: new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }),
    }),
  };
}

describe("shared file page", () => {
  const assign = vi.fn();
  beforeEach(() => {
    invokeMock.mockReset();
    assign.mockReset();
    Object.defineProperty(window, "location", { value: { ...window.location, assign }, writable: true });
  });

  it("creates dedicated /share/ links without changing the short-link prefix", () => {
    expect(shareUrl("abc_123")).toBe(`${window.location.origin}/share/abc_123`);
    expect(shareUrl("token/with slash")).toBe(`${window.location.origin}/share/token%2Fwith%20slash`);
  });

  it("loads directly by token and asks for the download link only when Download is pressed", async () => {
    invokeMock.mockResolvedValueOnce({
      data: { ready: true, filename: "report.pdf", size_bytes: 2097152, mime_type: "application/pdf" },
      error: null,
    });
    open();
    expect(await screen.findByText("report.pdf")).toBeInTheDocument();
    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(invokeMock.mock.calls[0][1].body).toEqual({ token: "abc123", password: "", mode: "info" });
    expect(assign).not.toHaveBeenCalled();

    invokeMock.mockResolvedValueOnce({ data: { download_url: "https://files.test/one-time", expires_in: 15 }, error: null });
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://files.test/one-time"));
    expect(invokeMock.mock.calls[1][1].body).toEqual({ token: "abc123", password: "", mode: "download" });
  });

  it("keeps the password gate closed until the correct password is supplied", async () => {
    invokeMock.mockResolvedValueOnce(httpError(401, { error: "password required", password_required: true }));
    open("protected");
    expect(await screen.findByLabelText("Password required")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
    expect(screen.queryByText("secret.pdf")).toBeNull();

    invokeMock.mockResolvedValueOnce(httpError(401, { error: "invalid password" }));
    fireEvent.change(screen.getByLabelText("Password required"), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    expect(await screen.findByText("That password is not correct. Try again.")).toBeInTheDocument();
    expect(screen.getByLabelText("Password required")).toBeInTheDocument();

    invokeMock.mockResolvedValueOnce({
      data: { ready: true, filename: "secret.pdf", size_bytes: 1024, mime_type: "application/pdf" },
      error: null,
    });
    fireEvent.change(screen.getByLabelText("Password required"), { target: { value: "correct" } });
    fireEvent.click(screen.getByRole("button", { name: "Unlock" }));
    expect(await screen.findByText("secret.pdf")).toBeInTheDocument();
    expect(invokeMock.mock.calls[2][1].body).toEqual({ token: "protected", password: "correct", mode: "info" });
  });

  it.each([
    ["invalid token", 404, "Shared file not found"],
    ["not found", 404, "Shared file not found"],
    ["expired", 410, "This link has expired"],
    ["revoked", 410, "This file is no longer shared"],
    ["download limit reached", 410, "Download limit reached"],
  ])("shows a clear %s state with no download", async (code, status, heading) => {
    invokeMock.mockResolvedValueOnce(httpError(status, { error: code }));
    open();
    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Unlock" })).toBeNull();
  });
});
