import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";

const invokeMock = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invokeMock(...args) } },
}));

import SharePage from "../SharePage";

const open = () =>
  render(
    <HelmetProvider>
      <MemoryRouter initialEntries={["/share/abc123"]}>
        <Routes>
          <Route path="/share/:token" element={<SharePage />} />
        </Routes>
      </MemoryRouter>
    </HelmetProvider>,
  );

describe("shared file page", () => {
  const assign = vi.fn();
  beforeEach(() => {
    invokeMock.mockReset();
    assign.mockReset();
    Object.defineProperty(window, "location", { value: { ...window.location, assign }, writable: true });
  });

  it("asks for the download link only when Download is pressed", async () => {
    invokeMock.mockResolvedValueOnce({
      data: { ready: true, filename: "report.pdf", size_bytes: 2097152, mime_type: "application/pdf" },
      error: null,
    });
    open();
    expect(await screen.findByText("report.pdf")).toBeInTheDocument();
    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(invokeMock.mock.calls[0][1].body.mode).toBe("info");
    expect(assign).not.toHaveBeenCalled();

    invokeMock.mockResolvedValueOnce({ data: { download_url: "https://files.test/one-time", expires_in: 15 }, error: null });
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://files.test/one-time"));
    expect(invokeMock.mock.calls[1][1].body).toEqual({ token: "abc123", password: "", mode: "download" });
  });

  it("shows no Download button for a link that is no longer valid", async () => {
    invokeMock.mockResolvedValueOnce({ data: { error: "revoked" }, error: null });
    open();
    expect(await screen.findByText("revoked")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
  });
});
