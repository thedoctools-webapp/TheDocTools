import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProductAnalyticsSummary from "./ProductAnalyticsSummary";
const mocks = vi.hoisted(() => ({ read: vi.fn(), download: vi.fn() }));
vi.mock("@/lib/accountExport", () => ({ readAllRows: mocks.read }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/files/download", () => ({ saveBrowserDownload: mocks.download }));
function mount() { return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><ProductAnalyticsSummary /></QueryClientProvider>); }
describe("product report access outcomes", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("provides a local aggregate-only CSV after a complete read", async () => {
    mocks.read.mockResolvedValue([{ event_id: "one", name: "tool.run_succeeded", occurred_at: "2026-12-26", properties: { tool_slug: "merge-pdf", duration_ms: 25, filename: "private.pdf" } }]);
    const create = vi.fn((_blob: Blob) => "blob:test-product-report");
    vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: vi.fn() });
    mount(); await screen.findByText("merge-pdf");
    fireEvent.click(screen.getByRole("button", { name: "Export product report CSV" }));
    expect(mocks.download).toHaveBeenCalledWith("blob:test-product-report", "doctools-product-analytics.csv");
    expect(create.mock.calls[0][0]).toBeInstanceOf(Blob);
    expect(screen.queryByText("private.pdf")).toBeNull();
    vi.unstubAllGlobals();
  });
  it("offers no export when the underlying read fails", async () => {
    mocks.read.mockRejectedValue(new Error("Access refused")); mount();
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("could not be read"));
    expect(screen.getByRole("button", { name: "Export product report CSV" })).toBeDisabled();
    expect(mocks.download).not.toHaveBeenCalled();
  });
});