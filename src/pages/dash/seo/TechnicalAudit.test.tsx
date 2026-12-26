import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TechnicalAudit from "./TechnicalAudit";

const mocks = vi.hoisted(() => ({ download: vi.fn() }));
vi.mock("@/lib/files/download", () => ({ saveBrowserDownload: mocks.download }));
const report = {
  source: "Generated HTML", testedAt: "2026-12-26T06:23:00+00:00", urlsChecked: 30, sitemapUrls: 30,
  internalLinks: 60, counts: { orphan: 30 },
  issues: Array.from({ length: 30 }, (_, n) => ({ path: `/tool-${String(n).padStart(2, "0")}`, code: "orphan", details: "No incoming pages", severity: "P3" })),
  linkCoverage: [{ path: "/target", incomingPages: 2, outgoingPages: 3, unverifiedLinks: 0, forwardingLinks: 1 }],
};
function mount(entry = "/dashboard/seo/audits") {
  return render(<MemoryRouter initialEntries={[entry]}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><TechnicalAudit /></QueryClientProvider></MemoryRouter>);
}
describe("technical audit controls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const NativeURL = URL;
    vi.stubGlobal("URL", class extends NativeURL {
      static createObjectURL = vi.fn((_blob: Blob) => "blob:seo-test");
      static revokeObjectURL = vi.fn();
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => report }));
  });
  afterEach(() => vi.unstubAllGlobals());
  it("paginates findings while search covers the complete report", async () => {
    mount(); await screen.findByText("P3 | /tool-00");
    expect(screen.queryByText("P3 | /tool-29")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Next audit page" }));
    expect(screen.getByText("P3 | /tool-29")).toBeVisible();
    fireEvent.change(screen.getByRole("textbox", { name: "Search audit findings" }), { target: { value: "tool-29" } });
    expect(screen.getByText("P3 | /tool-29")).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("1 matching findings | Page 1 of 1");
  });
  it("exports all matching findings even when only the first page is visible", async () => {
    const create = vi.fn((_blob: Blob) => "blob:seo-test");
    vi.mocked(URL.createObjectURL).mockImplementation(create);
    mount(); await screen.findByText("P3 | /tool-00");
    fireEvent.click(screen.getByRole("button", { name: "Export audit CSV" }));
    expect(mocks.download).toHaveBeenCalledWith("blob:seo-test", "doctools-seo-audit.csv");
    const blob = create.mock.calls[0][0];
    const contents = await new Promise<string>((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.readAsText(blob); });
    expect(contents).toContain("/tool-29");
    expect(contents).toContain(report.testedAt);
    vi.restoreAllMocks();
  });
  it("shows actual per-page link coverage and exports it separately", async () => {
    vi.mocked(URL.createObjectURL).mockReturnValue("blob:links-test");
    mount(); await screen.findByText("P3 | /tool-00");
    fireEvent.click(screen.getByRole("button", { name: "Internal link coverage" }));
    expect(screen.getByRole("rowheader", { name: "/target" })).toBeVisible();
    expect(screen.getByRole("columnheader", { name: "Incoming pages" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Export audit CSV" }));
    expect(mocks.download).toHaveBeenCalledWith("blob:links-test", "doctools-link-coverage.csv");
    vi.restoreAllMocks();
  });
  it("does not invent coverage for older snapshots", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: true, json: async () => ({ ...report, linkCoverage: undefined }) } as Response);
    mount("/dashboard/seo/audits?view=links");
    await screen.findByText("Link coverage is unavailable in this snapshot");
    expect(screen.getByRole("button", { name: "Export audit CSV" })).toBeDisabled();
  });
  it("refuses malformed reports rather than displaying metrics or exporting", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: true, json: async () => ({ ...report, testedAt: "not a date" }) } as Response);
    mount(); await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("No valid build audit"));
    expect(screen.getByRole("button", { name: "Export audit CSV" })).toBeDisabled();
    expect(screen.queryByText("URLs checked")).toBeNull();
  });
  it("honors priority filters from the URL and reports no matches", async () => {
    mount("/dashboard/seo/audits?severity=P1&page=200");
    await screen.findByText("No results match these filters");
    expect(screen.getByRole("status")).toHaveTextContent("0 matching findings | Page 1 of 1");
  });
});